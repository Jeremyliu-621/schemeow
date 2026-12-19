#!/usr/bin/env node
// tool-conformance: check Composio tools against OpenAI, Anthropic and Gemini, heal the broken ones,
// and look up where a tool disagrees with the vendor's own API.
//
//   tool-conformance check <toolkit | TOOL_SLUG...> [--provider openai] [--live] [--json]
//   tool-conformance heal  <toolkit | TOOL_SLUG...> [--out healed.json] [--json]
//   tool-conformance drift <toolkit | TOOL_SLUG> [--json]
//   tool-conformance watch <toolkit...> [--notify] [--send]
//   tool-conformance mcp                         start the MCP server on stdio
//
// Exit code 1 when `check` finds a broken tool, so it can gate CI.

import fs from 'node:fs';
import { PROVIDER_IDS, checkTool, drift, healTool, loadTools } from '../src/lib.mjs';

const argv = process.argv.slice(2);
const flag = (k) => argv.includes(k);
const opt = (k) => (argv.includes(k) ? argv[argv.indexOf(k) + 1] : undefined);
const positional = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--provider', '--out', '--source'].includes(argv[i - 1])));
const [cmd, ...targets] = positional;
const json = flag('--json');
const providers = opt('--provider') ? opt('--provider').split(',') : PROVIDER_IDS;

const c = process.stdout.isTTY && !json ? { red: (s) => `\x1b[31m${s}\x1b[0m`, green: (s) => `\x1b[32m${s}\x1b[0m`, dim: (s) => `\x1b[2m${s}\x1b[0m`, bold: (s) => `\x1b[1m${s}\x1b[0m` } : { red: String, green: String, dim: String, bold: String };

const HELP = `tool-conformance: do Composio's tools work with the AI you give them to?

  check <toolkit | TOOL_SLUG...>   find tools that OpenAI, Anthropic or Gemini will refuse
      --provider openai,anthropic   only these providers (default: all three)
      --live                        also send each tool to the provider APIs (needs their keys)
  heal  <toolkit | TOOL_SLUG...>   fix the broken ones and show exactly what changed
      --out healed.json             write the healed tool definitions
  drift <toolkit | TOOL_SLUG>      where tools disagree with the vendor's published API
  watch <toolkit...>               re-check, heal what newly broke, alert when it matters
      --notify [--send]             post alerts to WATCH_WEBHOOK_URL (dry run without --send)
  mcp                              run as an MCP server (stdio) for agents

  --json     machine-readable output
  --source   api | local (default: Composio's API when COMPOSIO_API_KEY is set)

Toolkits are lowercase (github), tools are uppercase slugs (GITHUB_CREATE_AN_ISSUE).`;

async function load() {
  const toolkit = targets.find((t) => t === t.toLowerCase());
  const slugs = targets.filter((t) => t !== t.toLowerCase());
  const tools = await loadTools({ toolkit, slugs, source: opt('--source') });
  if (!tools.length) throw new Error(`no tools found for ${targets.join(' ')}`);
  return tools;
}

async function main() {
  if (!cmd || flag('--help') || cmd === 'help') return console.log(HELP);
  if (cmd === 'mcp') return import('../src/mcp.mjs');
  if (cmd === 'watch') {
    const { watch } = await import('../src/watch.mjs');
    const r = await watch(targets, { notify: flag('--notify'), send: flag('--send') });
    if (json) console.log(JSON.stringify(r, null, 2));
    return;
  }

  if (cmd === 'check') {
    const tools = await load();
    const results = [];
    for (const t of tools) results.push(await checkTool(t, { providers, live: flag('--live') }));
    const bad = results.filter((r) => !r.ok);
    if (json) console.log(JSON.stringify({ checked: results.length, broken: bad.length, providers, results: bad }, null, 2));
    else {
      for (const r of bad) {
        console.log(`${c.red('✗')} ${c.bold(r.slug)}`);
        for (const p of r.problems) console.log(`    ${c.dim(p.provider.padEnd(9))} ${p.message}`);
      }
      console.log(`\n${results.length} tools checked against ${providers.join(', ')}: ${bad.length ? c.red(`${bad.length} broken`) : c.green('all fine')}${bad.length ? c.dim(`  (run: tool-conformance heal ${targets.join(' ')})`) : ''}`);
    }
    process.exitCode = bad.length ? 1 : 0;
    return;
  }

  if (cmd === 'heal') {
    const tools = await load();
    const out = [];
    for (const t of tools) {
      const before = await checkTool(t, { providers });
      if (before.ok) continue;
      out.push(await healTool(t, { providers }));
    }
    if (opt('--out')) fs.writeFileSync(opt('--out'), JSON.stringify(out.filter((h) => h.healed).map((h) => ({ declareAs: h.declareAs, slug: h.slug, tool: h.tool })), null, 2));
    if (json) console.log(JSON.stringify(out.map(({ tool, ...h }) => h), null, 2));
    else {
      for (const h of out) {
        console.log(`${h.healed ? c.green('✓') : c.red('✗')} ${c.bold(h.slug)}${h.declareAs !== h.slug ? c.dim(` (declare as ${h.declareAs})`) : ''}`);
        for (const f of h.fixes) console.log(`    ${f.exact ? 'exact ' : c.dim('looser')} ${f.kind}${f.path ? c.dim(` at ${f.path}`) : ''}: ${f.why}`);
        if (!h.healed) for (const p of h.remaining) console.log(`    ${c.red('still')} ${p.message}`);
      }
      const ok = out.filter((h) => h.healed).length;
      console.log(`\n${tools.length} tools, ${out.length} broken, ${c.green(`${ok} healed`)}${out.length - ok ? `, ${c.red(`${out.length - ok} not`)}` : ''}${opt('--out') ? ` -> ${opt('--out')}` : ''}`);
    }
    return;
  }

  if (cmd === 'drift') {
    const t = targets[0];
    const r = drift(t === t?.toLowerCase() ? { toolkit: t } : { slug: t });
    if (json || r.error) return console.log(JSON.stringify(r, null, 2));
    for (const f of r.findings) {
      console.log(`${f.severity === 'high' ? c.red('●') : '●'} ${c.bold(f.tool)}${f.param ? `.${f.param}` : ''}  ${c.dim(f.kind)}`);
      if (f.tool_value != null && f.tool_value !== '') console.log(`    composio: ${JSON.stringify(f.tool_value).slice(0, 160)}`);
      console.log(`    vendor:   ${JSON.stringify(f.vendor_value).slice(0, 160)}  ${c.dim(f.endpoint)}`);
      if (f.fix) console.log(`    fix:      ${JSON.stringify(f.fix).slice(0, 200)}`);
    }
    console.log(`\n${r.findings.length} findings${r.precisionHeldOut ? c.dim(`  (checker precision on held-out apps: ${r.precisionHeldOut.real}/${r.precisionHeldOut.real + r.precisionHeldOut.fp})`) : ''}`);
    return;
  }
  console.log(HELP);
  process.exitCode = 2;
}

main().catch((e) => {
  console.error(c.red(`error: ${e.message}`));
  process.exitCode = 2;
});
