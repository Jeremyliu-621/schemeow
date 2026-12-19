// When did Stripe stop accepting an argument a Composio tool still sends?
// Stripe's spec repo is tagged per release, and each tag's spec names its API version. For every
// Stripe finding about an argument, look the argument up at the same operation in older specs and
// record the newest API version that still had it.
//   node partb/stripe-history.mjs   -> data/partb/stripe-history.json
import fs from 'node:fs';
const DIR = 'data/partb/specs/stripe-history';
const specs = fs.readdirSync(DIR).map((f) => JSON.parse(fs.readFileSync(`${DIR}/${f}`, 'utf8')))
  .sort((a, b) => b.info.version.localeCompare(a.info.version));
const opIndex = (s) => {
  const m = new Map();
  for (const [p, item] of Object.entries(s.paths)) for (const [verb, op] of Object.entries(item)) if (op?.operationId) m.set(op.operationId, op);
  return m;
};
const indexes = specs.map((s) => [s.info.version, opIndex(s)]);
const argsOf = (op) => {
  const body = op.requestBody?.content?.['application/x-www-form-urlencoded']?.schema?.properties ?? {};
  return new Set([...Object.keys(body), ...(op.parameters ?? []).map((p) => p.name)]);
};
const { findings } = JSON.parse(fs.readFileSync('data/partb/findings.json', 'utf8'));
const out = {};
for (const f of findings.filter((f) => f.toolkit === 'stripe' && f.kind === 'unknown_param')) {
  const seen = indexes.map(([v, idx]) => [v, idx.has(f.op) ? argsOf(idx.get(f.op)).has(f.param) : null]);
  const lastHad = seen.find(([, has]) => has)?.[0] ?? null;
  out[`${f.tool}|${f.param}`] = { op: f.op, param: f.param, last_version_with_it: lastHad, history: Object.fromEntries(seen) };
  console.log(f.tool.padEnd(48), f.param.padEnd(26), lastHad ?? 'never in any sampled version');
}
fs.writeFileSync('data/partb/stripe-history.json', JSON.stringify({ versions: indexes.map(([v]) => v), args: out }, null, 1));
