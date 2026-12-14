export type Audience = "worker" | "customer" | "both";
export type AudienceFilter = "worker" | "customer" | "all";

export interface FaqItem {
  id: string;
  intent_tag: string;
  audience: Audience;
  category: string;
  question: string;
  reply: string;
}

/** Filters FAQs by caller role so worker-only and customer-only answers never leak across roles. */
export function isFaqAllowedForAudience(faqAudience: Audience, caller: AudienceFilter): boolean {
  if (caller === "all" || faqAudience === "both") return true;
  return faqAudience === caller;
}

/** Searches FAQs by keyword overlap across question, reply, category, and intent_tag. */
export function searchFaqs(
  faqs: FaqItem[],
  query: string,
  audience: AudienceFilter = "all",
  limit = 5,
): Array<FaqItem & { score: number }> {
  const tokens = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1);

  return faqs
    .filter((f) => isFaqAllowedForAudience(f.audience, audience))
    .map((faq) => {
      const haystack = `${faq.question} ${faq.reply} ${faq.category} ${faq.intent_tag}`.toLowerCase();
      const score = tokens.reduce((acc, tok) => acc + (haystack.includes(tok) ? 1 : 0), 0);
      return { ...faq, score };
    })
    .filter((item) => tokens.length === 0 || item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, Math.min(limit, 20)));
}

/** Summarizes FAQ counts grouped by audience and category. */
export function countFaqs(faqs: FaqItem[], audience: AudienceFilter = "all") {
  const filtered = faqs.filter((f) => isFaqAllowedForAudience(f.audience, audience));
  const byCategory: Record<string, number> = {};
  const byAudience: Record<string, number> = {};

  for (const faq of filtered) {
    byCategory[faq.category] = (byCategory[faq.category] ?? 0) + 1;
    byAudience[faq.audience] = (byAudience[faq.audience] ?? 0) + 1;
  }

  return {
    total: filtered.length,
    byAudience,
    byCategory,
  };
}

export interface EscalationCheckResult {
  escalate: boolean;
  reason: string | null;
  policyTag: string;
}

/** Deterministic guardrail check for high-risk support requests before any LLM runs. */
export function checkEscalationPolicy(message: string, role: "worker" | "customer"): EscalationCheckResult {
  const text = message.trim();

  const hasTimesheet = /\b(?:timesheet|hours|hrs?|clock\s*(?:in|out)?|time)\b/i.test(text);
  const hasApproved = /\b(?:ap+rov\w*|locked|signed\s+off|finali[sz]ed)\b/i.test(text);
  const hasEdit = /\b(?:edit|change|update|modify|fix|unlock|wrong)\b/i.test(text);

  if (hasTimesheet && hasApproved && hasEdit) {
    return {
      escalate: true,
      policyTag: `${role}_approved_timesheet_edit`,
      reason: "Approved timesheets are locked and require Level 2 support review.",
    };
  }

  if (/\b(?:less\s+money|pay\s+dispute|overcharg\w*|double\s+charg\w*|missing\s+(?:pay|deposit))\b/i.test(text)) {
    return {
      escalate: true,
      policyTag: `${role}_financial_dispute`,
      reason: "Financial or billing disputes must be escalated to support.",
    };
  }

  return {
    escalate: false,
    policyTag: "standard_faq",
    reason: null,
  };
}
