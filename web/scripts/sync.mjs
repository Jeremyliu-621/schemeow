// Turn ../data/report-<provider>.json into the one compact file the site reads.
//   npm run sync   (after `node src/report.mjs <provider>` in the parent folder)
//
// Every failure lands in one of three buckets, which is all the site shows at the top level:
//   sdk   - Composio's SDK throws while preparing the tool (nothing is sent)
//   shape - the provider's API refuses the tool's parameter schema
//   name  - the provider's API refuses the tool's name

import fs from 'node:fs';

const PROVIDERS = ['openai', 'anthropic', 'gemini'];

const bucketOf = (raw) => (raw.startsWith('SDK throws') ? 'sdk' : raw.startsWith('name rejected') ? 'name' : 'shape');

// A short, readable reason for the per-tool list.
const reasonOf = (raw) =>
  [
    [/native fallback requires maxLength/, 'regex needs a length limit'],
    [/unsafe backtracking/, 'regex could hang'],
    [/pattern exceeds/, 'regex too long'],
    [/\(\?i\)|Invalid regular expression/, 'regex syntax'],
    [/call stack|visits/, 'schema too deep'],
    [/\$schema/, 'nested $schema'],
    [/alias/, 'parameter names clash'],
    [/Unresolved JSON Schema reference/, 'broken $ref'],
    [/top level|not have 'oneOf'/, 'parameters are anyOf/oneOf at the top'],
    [/numeric value .* too large/, 'number too large'],
    [/is not a 'regex'/, 'regex the AI can’t read (\\p{…})'],
    [/Input tokens exceed/, 'tool too big for the model'],
    [/ref loops/, 'schema refers to itself'],
    [/invalid argument/i, 'refused, no reason given'],
    [/^name rejected/, 'name not allowed'],
  ].find(([re]) => re.test(raw))?.[1] ?? raw.replace(/^\w+ rejects: /, '').slice(0, 80);

const out = { at: null, totalTools: 0, totalToolkits: 0, providers: {}, toolkits: {}, tools: [] };

for (const p of PROVIDERS) {
  const file = `../data/report-${p}.json`;
  if (!fs.existsSync(file)) {
    out.providers[p] = null;
    continue;
  }
  const r = JSON.parse(fs.readFileSync(file, 'utf8'));
  out.at = r.at;
  out.totalTools = r.tools;
  out.totalToolkits = r.totalToolkits;
  const buckets = { sdk: new Set(), shape: new Set(), name: new Set() };
  for (const [slug, tk, raw] of r.failingTools) {
    const b = bucketOf(raw);
    buckets[b].add(slug);
    out.tools.push([slug, tk, p, b, reasonOf(raw)]);
  }
  out.providers[p] = {
    failing: r.failing,
    ok: r.ok,
    unchecked: r.unchecked,
    toolkits: r.toolkits.length,
    buckets: Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, v.size])),
  };
  out.providers[p].toolkits = r.toolkits.filter((t) => t.failing).length;
  for (const t of r.toolkits) {
    const k = (out.toolkits[t.slug] ??= { tools: t.tools, failing: {} });
    if (t.failing) k.failing[p] = t.failing;
  }
}

fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/results.json', JSON.stringify(out));
console.log('wrote src/data/results.json', Object.fromEntries(Object.entries(out.providers).map(([k, v]) => [k, v ? v.buckets : 'not run'])));

// Part B: vendor drift. Slim the report down to what the Drift page shows.
const partb = '../data/partb/report.json';
if (fs.existsSync(partb)) {
  const d = JSON.parse(fs.readFileSync(partb, 'utf8'));
  const clip = (v) => (Array.isArray(v) ? (v.length > 8 ? [...v.slice(0, 8), `+${v.length - 8} more`] : v) : v);
  d.findings = d.findings.map((f) => ({
    id: f.id, kind: f.kind, severity: f.severity, toolkit: f.toolkit, tool: f.tool, method: f.method, path: f.path,
    param: f.param ?? null, vendor_param: f.vendor_param ?? null, tool_value: clip(f.tool_value) ?? null, vendor_value: clip(f.vendor_value) ?? null,
    label: f.label ?? null, note: f.label_note ?? null, docs: f.docs ?? null,
  }));
  fs.writeFileSync('src/data/drift.json', JSON.stringify(d));
  console.log('wrote src/data/drift.json', d.totals);
}

// Healing: how many of the failing tools OpenAI accepts after src/heal.mjs.
const healFile = '../data/heal-openai.json';
if (fs.existsSync(healFile)) {
  const h = JSON.parse(fs.readFileSync(healFile, 'utf8'));
  const causes = {};
  for (const [cause, v] of Object.entries(h.byCause)) {
    const k = [
      [/native fallback|maxLength/, 'regex needs a length limit'],
      [/InvalidPattern/, 'regex the SDK refuses'],
      [/top level|schema must have type/, 'inputs are anyOf/oneOf at the top'],
      [/name/, 'name not allowed'],
      [/numeric value/, 'number too large'],
      [/\$schema/, 'nested $schema'],
      [/call stack|visits/, 'schema refers to itself'],
      [/is not a/, 'regex the AI can’t read'],
      [/Input tokens/, 'tool too big for the model'],
      [/valid JSON Schema/, 'invalid schema'],
      [/reference/, 'broken $ref'],
    ].find(([re]) => re.test(cause))?.[1] ?? cause.slice(0, 60);
    const c = (causes[k] ??= { tools: 0, fixed: 0 });
    c.tools += v.tools; c.fixed += v.fixed;
  }
  fs.writeFileSync('src/data/heal.json', JSON.stringify({ at: h.at, before: h.failingBefore, fixed: h.fixedNow, exact: h.exactFixes, causes: Object.entries(causes).map(([reason, v]) => ({ reason, ...v })).sort((a, b) => b.tools - a.tools), still: h.stillFailing }));
  console.log('wrote src/data/heal.json', h.fixedNow, '/', h.failingBefore);
}
