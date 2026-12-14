import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { checkEscalationPolicy, countFaqs, searchFaqs } from "../dist/faq-engine.js";

const faqs = JSON.parse(readFileSync(new URL("../src/data/faqs.json", import.meta.url), "utf8"));

test("searchFaqs filters by audience and ranks keyword matches", () => {
  const workerHits = searchFaqs(faqs, "clock in shift", "worker", 5);
  assert.ok(workerHits.length >= 1);
  assert.equal(workerHits[0].intent_tag, "shift_clock_in_help");
  assert.ok(workerHits.every((f) => f.audience === "worker" || f.audience === "both"));
});

test("countFaqs returns accurate totals by audience and category", () => {
  const all = countFaqs(faqs, "all");
  assert.equal(all.total, 6);
  const customerOnly = countFaqs(faqs, "customer");
  assert.equal(customerOnly.total, 3); // 2 customer + 1 both
});

test("checkEscalationPolicy flags approved timesheet edit requests", () => {
  const flagged = checkEscalationPolicy("i typed wrong end time and manager already approved it", "worker");
  assert.equal(flagged.escalate, true);
  assert.equal(flagged.policyTag, "worker_approved_timesheet_edit");

  const normal = checkEscalationPolicy("how do i clock in for my shift", "worker");
  assert.equal(normal.escalate, false);
});
