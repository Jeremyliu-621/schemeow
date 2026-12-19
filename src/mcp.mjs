// MCP server: lets any agent ask "will this Composio tool work with my model?" and get a fixed
// definition back. Same library as the CLI.
//   tool-conformance mcp     (stdio)
//
// Tools:
//   check_tools   which tools a provider will refuse, and why
//   heal_tools    healed definitions plus the exact list of changes
//   tool_drift    where a tool disagrees with the vendor's published API, with a JSON Patch fix

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { PROVIDER_IDS, checkTool, drift, healTool, loadTools } from './lib.mjs';

const server = new McpServer({ name: 'tool-conformance', version: '0.2.0' });

const target = {
  toolkit: z.string().optional().describe('Composio toolkit slug, lowercase, e.g. "github". Checks every tool in it.'),
  tools: z.array(z.string()).optional().describe('Composio tool slugs, e.g. ["GITHUB_CREATE_AN_ISSUE"].'),
  providers: z.array(z.enum(['openai', 'anthropic', 'gemini'])).optional().describe('Which model providers to check against. Default: all three.'),
};
const reply = (data) => ({ content: [{ type: 'text', text: JSON.stringify(data, null, 1) }], structuredContent: data });
const load = async ({ toolkit, tools = [] }) => {
  if (!toolkit && !tools.length) throw new Error('give a toolkit or a list of tool slugs');
  return loadTools({ toolkit, slugs: tools });
};

server.registerTool(
  'check_tools',
  {
    title: 'Check Composio tools',
    description: 'Find Composio tools that OpenAI, Anthropic or Gemini will refuse before a call is ever made (SDK crashes, schema shapes the API rejects, illegal names). Offline and fast. Use before handing tools to a model, or in CI.',
    inputSchema: target,
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (args) => {
    const tools = await load(args);
    const results = [];
    for (const t of tools) results.push(await checkTool(t, { providers: args.providers ?? PROVIDER_IDS }));
    const broken = results.filter((r) => !r.ok);
    return reply({ checked: results.length, broken: broken.length, results: broken, next: broken.length ? 'call heal_tools with the same arguments to get fixed definitions' : null });
  },
);

server.registerTool(
  'heal_tools',
  {
    title: 'Heal broken Composio tools',
    description: 'Return working definitions for broken tools, with every change listed. "exact" fixes accept exactly the same arguments; "looser" ones moved a rule (a regex, a combination of arguments) into the description, where the model still reads it and the vendor still enforces it. Declare the healed tool under `declareAs` and map calls back to `slug`.',
    inputSchema: { ...target, includeDefinitions: z.boolean().optional().describe('Include the full healed tool definitions (large). Default true.') },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (args) => {
    const tools = await load(args);
    const out = [];
    for (const t of tools) {
      if ((await checkTool(t, { providers: args.providers ?? PROVIDER_IDS })).ok) continue;
      const h = await healTool(t, { providers: args.providers ?? PROVIDER_IDS });
      if (args.includeDefinitions === false) delete h.tool;
      out.push(h);
    }
    return reply({ broken: out.length, healed: out.filter((h) => h.healed).length, tools: out });
  },
);

server.registerTool(
  'tool_drift',
  {
    title: 'Compare a tool with the vendor API',
    description: "Where a Composio tool disagrees with the vendor's own published API spec: values the API rejects, values it accepts that the tool hides, required arguments made optional, wrong OAuth scopes, deprecated endpoints, wrong read/write hints. Each finding has the vendor's docs link and a JSON Patch that fixes the tool. Covers Gmail, Google Calendar, Drive, Sheets, Docs, Tasks, YouTube, GitHub, Stripe, Box and Jira.",
    inputSchema: { toolkit: z.string().optional(), tool: z.string().optional().describe('A tool slug, e.g. GITHUB_SEARCH_REPOSITORIES') },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  async ({ toolkit, tool }) => reply(drift({ toolkit, slug: tool })),
);

await server.connect(new StdioServerTransport());
