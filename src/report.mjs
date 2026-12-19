// Join check results back onto every catalog tool and print the numbers per provider.
//   node src/report.mjs anthropic [gemini ...] > data/report-<provider>.json
//
// A tool fails on a provider if Composio's SDK throws while converting it, if the provider rejects
// its schema, or (Gemini) if its name starts with a digit.

import fs from 'node:fs';
import { tools } from './catalog.mjs';
import { hash } from './convert.mjs';
import { PROVIDERS } from './providers.mjs';

const NAME_RULES = { gemini: /^[A-Za-z_][A-Za-z0-9_.:-]{0,127}$/, anthropic: /^[A-Za-z0-9_-]{1,128}$/, openai: /^[A-Za-z0-9_-]{1,128}$/ };

// Collapse an error message into a cause: drop paths, request ids and quoted values.
const causeOf = (e) =>
  e
    .replace(/\(request_id[^)]*\)?.*$/, '')
    .replace(/^tools\.\d+\.custom\./, '')
    .replace(/"[^"]*"/g, '"…"')
    .replace(/'[^']*'/g, "'…'")
    .replace(/\b(properties|items|anyOf|oneOf|allOf|\$defs)[\w.$\[\]-]*/g, '<path>')
    .replace(/\d+/g, 'N')
    .trim()
    .slice(0, 140);

for (const name of process.argv.slice(2)) {
  const p = PROVIDERS[name];
  const results = new Map();
  for (const line of fs.readFileSync(`data/${name}.jsonl`, 'utf8').split('\n')) if (line) {
    const r = JSON.parse(line);
    results.set(r.hash, r);
  }

  const tally = { tools: 0, ok: 0, sdkThrows: 0, rejected: 0, badName: 0, unchecked: 0 };
  const causes = new Map(); // cause -> { tools, toolkits:Set, example }
  const toolkits = new Map(); // slug -> { name, tools, failing }
  const failingTools = []; // [slug, toolkit, cause]
  const add = (cause, t) => {
    failingTools.push([t.slug, t.toolkit?.slug, cause]);
    const c = causes.get(cause) ?? { tools: 0, toolkits: new Set(), example: t.slug };
    c.tools++;
    c.toolkits.add(t.toolkit?.slug);
    causes.set(cause, c);
  };

  for await (const t of tools()) {
    tally.tools++;
    const tk = toolkits.get(t.toolkit?.slug) ?? { name: t.toolkit?.name ?? t.toolkit?.slug, tools: 0, failing: 0 };
    tk.tools++;
    toolkits.set(t.toolkit?.slug, tk);
    const before = failingTools.length;
    let failed = false;
    if (!NAME_RULES[name].test(t.slug)) {
      tally.badName++;
      add(`name rejected (${name} function name rule)`, t);
      failed = true;
    }
    let schema;
    try {
      schema = await p.convert(t);
    } catch (e) {
      tally.sdkThrows++;
      add(`SDK throws: ${e.name}: ${causeOf(String(e.message)).slice(0, 90)}`, t);
      tk.failing++;
      continue;
    }
    const r = results.get(hash(schema));
    if (!r) tally.unchecked++;
    else if (!r.ok) {
      tally.rejected++;
      add(`${name} rejects: ${causeOf(r.error)}`, t);
      failed = true;
    }
    if (!failed && r) tally.ok++;
    if (failingTools.length > before) tk.failing++;
  }

  const out = {
    provider: name,
    at: new Date().toISOString(),
    ...tally,
    failing: tally.tools - tally.ok - tally.unchecked,
    causes: [...causes.entries()]
      .sort((a, b) => b[1].tools - a[1].tools)
      .map(([cause, c]) => ({ cause, tools: c.tools, toolkits: c.toolkits.size, example: c.example })),
    toolkits: [...toolkits.entries()].filter(([, v]) => v.failing).map(([slug, v]) => ({ slug, ...v })).sort((a, b) => b.failing - a.failing),
    totalToolkits: toolkits.size,
    failingTools,
  };
  fs.writeFileSync(`data/report-${name}.json`, JSON.stringify(out, null, 2));
  const pct = (n) => ((n / tally.tools) * 100).toFixed(2) + '%';
  console.log(`\n${name}: ${out.failing} of ${tally.tools} tools fail (${pct(out.failing)}); ${tally.unchecked} unchecked`);
  for (const c of out.causes.slice(0, 12)) console.log(`  ${String(c.tools).padStart(6)} tools ${String(c.toolkits).padStart(4)} toolkits  ${c.cause}  (e.g. ${c.example})`);
}
