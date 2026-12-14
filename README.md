# FAQ Support MCP Server (`faq-mcp-server`)

A lightweight **Model Context Protocol (MCP)** server written in TypeScript using `@modelcontextprotocol/sdk` and `zod`. It gives AI assistants (Antigravity, Claude Desktop, Cursor, etc.) structured tools to search support FAQs with role-based filtering, inspect FAQ coverage, and run deterministic escalation guardrails.

## Tools Exposed

1. **`search_faqs`** — Keyword search across FAQs with strict `audience` filtering (`worker`, `customer`, or `all`) so role-specific policies never leak across user types.
2. **`count_faqs`** — Returns FAQ totals grouped by `audience` and `category`.
3. **`check_escalation_policy`** — Deterministic pre-LLM guardrail that flags high-risk requests (e.g., editing an already-approved timesheet or financial/billing disputes) for human escalation.

## Quick Start

```bash
npm install
npm run build
npm test
```

## Connect to Antigravity / Claude Desktop (`mcp_config.json`)

```json
{
  "mcpServers": {
    "faq-support": {
      "command": "node",
      "args": ["C:/Users/namin/faq-mcp-server/dist/index.js"]
    }
  }
}
```
