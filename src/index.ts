import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { checkEscalationPolicy, countFaqs, searchFaqs, type FaqItem } from "./faq-engine.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const faqsPath = join(__dirname, "..", "src", "data", "faqs.json");
const faqs: FaqItem[] = JSON.parse(readFileSync(faqsPath, "utf8"));

const server = new McpServer({
  name: "faq-mcp-server",
  version: "1.0.0",
});

server.tool(
  "search_faqs",
  "Search support FAQs by keyword with strict audience (worker/customer) filtering.",
  {
    query: z.string().min(1).describe("User question or keywords to search for"),
    audience: z.enum(["worker", "customer", "all"]).default("all").describe("Caller role filter"),
    limit: z.number().int().min(1).max(20).default(5).describe("Maximum number of FAQs to return"),
  },
  async ({ query, audience, limit }) => {
    const matches = searchFaqs(faqs, query, audience, limit);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ count: matches.length, matches }, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "count_faqs",
  "Return active FAQ counts grouped by audience and category.",
  {
    audience: z.enum(["worker", "customer", "all"]).default("all").describe("Audience filter"),
  },
  async ({ audience }) => {
    const summary = countFaqs(faqs, audience);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(summary, null, 2),
        },
      ],
    };
  },
);

server.tool(
  "check_escalation_policy",
  "Run deterministic guardrail rules to check if a support message must be escalated to a human.",
  {
    message: z.string().min(1).describe("Incoming support message"),
    role: z.enum(["worker", "customer"]).describe("Verified caller role"),
  },
  async ({ message, role }) => {
    const result = checkEscalationPolicy(message, role);
    return {
      content: [
        {
          type: "text",
          text: JSON.stringify(result, null, 2),
        },
      ],
    };
  },
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Failed to start faq-mcp-server:", err);
  process.exit(1);
});
