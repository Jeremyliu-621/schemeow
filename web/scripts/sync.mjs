// Turn ../data/report-<provider>.json into the one compact file the site reads.
//   npm run sync   (after `node src/report.mjs <provider>` in the parent folder)

import fs from 'node:fs';

const PROVIDERS = ['anthropic', 'gemini', 'openai'];

// Every raw cause maps to one of these, in this order.
const CAUSES = [
  { id: 'lookahead', test: /native fallback requires maxLength/, title: 'Regex without a length limit', where: 'SDK', body: "The parameter's regex uses a lookahead and the schema sets no maxLength. Composio's SDK won't run that regex without a limit, so it throws while loading the tools." },
  { id: 'backtracking', test: /unsafe backtracking|pattern exceeds/, title: 'Regex the SDK calls unsafe', where: 'SDK', body: 'The regex could take very long on some inputs (catastrophic backtracking), or is too long. The SDK throws rather than run it.' },
  { id: 'union', test: /top level/, title: 'Parameters that are "one of" several shapes', where: 'Adapter', body: "The whole parameter object is an anyOf, oneOf or allOf. Claude only accepts a plain object at the top, and Composio's Anthropic adapter passes the schema through unchanged." },
  { id: 'name', test: /^name rejected/, title: 'Tool name the provider refuses', where: 'Adapter', body: 'Claude names allow letters, digits, _ and -. Some slugs contain dots. Gemini names must start with a letter or _, and some slugs start with a digit. The adapter sends the slug as is.' },
  { id: 'deep', test: /call stack|exceeds N visits/, title: 'Schema too deep to convert', where: 'SDK', body: 'The schema nests or refers to itself so deeply that conversion runs out of stack or hits a safety limit.' },
  { id: 'dialect', test: /\$schema/, title: 'Nested $schema keyword', where: 'Catalog', body: 'A nested part of the schema declares its own JSON Schema version. The SDK requires one version for the whole schema.' },
  { id: 'other', test: /./, title: 'Other conversion errors', where: 'SDK', body: 'Property names the SDK cannot alias safely, and a case-insensitive (?i) regex the TypeScript SDK rejects by design.' },
];
const causeId = (raw) => CAUSES.find((c) => c.test.test(raw)).id;

const out = { at: null, totalTools: 0, totalToolkits: 0, providers: {}, causes: CAUSES.map(({ test, ...c }) => c), toolkits: {}, tools: [] };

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
  const byCause = {};
  for (const [slug, tk, raw] of r.failingTools) {
    const id = causeId(raw);
    byCause[id] = (byCause[id] ?? 0) + 1;
    out.tools.push([slug, tk, p, id]);
  }
  out.providers[p] = { failing: r.failing, ok: r.ok, unchecked: r.unchecked, toolkits: r.toolkits.length, byCause };
  for (const t of r.toolkits) {
    const k = (out.toolkits[t.slug] ??= { tools: t.tools, failing: {} });
    k.failing[p] = t.failing;
  }
}

fs.mkdirSync('src/data', { recursive: true });
fs.writeFileSync('src/data/results.json', JSON.stringify(out));
console.log('wrote src/data/results.json', Object.fromEntries(Object.entries(out.providers).map(([k, v]) => [k, v?.failing ?? 'not run'])));
