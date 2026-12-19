// Recall by mutation: plant one known defect in a correctly matched tool, run the checker on the pair,
// and see whether it reports that defect. This measures the checker, given a correct match; it does
// not measure the matcher.
//   node partb/recall.mjs   -> data/partb/recall.json
import fs from 'node:fs';
import { loadSpec } from './specs.mjs';
import { diffPair } from './diff.mjs';
import { opParams } from './match.mjs';

const matches = JSON.parse(fs.readFileSync('data/partb/matches.json', 'utf8'));
const tools = new Map(fs.readFileSync('data/partb/tools.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((t) => [t.slug, t]));
let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const clone = (x) => JSON.parse(JSON.stringify(x));
const same = (a, b) => a.toLowerCase().replace(/[^a-z0-9]/g, '') === b.toLowerCase().replace(/[^a-z0-9]/g, '');

// Each mutation returns [mutated tool, expected kind, param] or null when the pair doesn't allow it.
const MUTATIONS = {
  enum_invalid(t, op) {
    const p = Object.keys(t.input_parameters?.properties ?? {}).find((k) => t.input_parameters.properties[k].enum && opParams(op).some((v) => same(v, k) && op.params[v].enum));
    if (!p) return null;
    const m = clone(t); m.input_parameters.properties[p].enum.push('not_a_real_value');
    return [m, 'enum_invalid', p];
  },
  enum_missing(t, op) {
    const p = Object.keys(t.input_parameters?.properties ?? {}).find((k) => (t.input_parameters.properties[k].enum?.length ?? 0) > 1 && opParams(op).some((v) => same(v, k) && op.params[v].enum?.length > 1));
    if (!p) return null;
    const m = clone(t); const e = m.input_parameters.properties[p].enum;
    const v = opParams(op).find((v) => same(v, p));
    const drop = e.find((x) => op.params[v].enum.includes(x) && x !== '' && !/unspecified$/i.test(x));
    if (drop == null) return null;
    m.input_parameters.properties[p].enum = e.filter((x) => x !== drop);
    return [m, 'enum_missing', p];
  },
  required_missing(t, op) {
    const req = new Set(t.input_parameters?.required ?? []);
    const p = [...req].find((k) => opParams(op).some((v) => same(v, k) && op.params[v].required && op.params[v].in !== 'path') && t.input_parameters.properties[k]?.default === undefined && !/auto|either|unless|omit|default/i.test(t.input_parameters.properties[k]?.description ?? ''));
    if (!p) return null;
    const m = clone(t); m.input_parameters.required = m.input_parameters.required.filter((k) => k !== p);
    return [m, 'required_missing', p];
  },
  readonly_but_writes(t, op) {
    if (!['DELETE', 'PATCH', 'PUT'].includes(op.method)) return null;
    const m = clone(t); m.tags = [...(m.tags ?? []).filter((x) => x !== 'destructiveHint'), 'readOnlyHint'];
    return [m, 'readonly_but_writes', undefined];
  },
  type_mismatch(t, op) {
    const p = Object.keys(t.input_parameters?.properties ?? {}).find((k) => t.input_parameters.properties[k].type === 'boolean' && opParams(op).some((v) => same(v, k) && op.params[v].type === 'boolean' && op.params[v].in === 'body'));
    if (!p) return null;
    const m = clone(t); m.input_parameters.properties[p].type = 'integer';
    return [m, 'type_mismatch', p];
  },
  scope_not_accepted(t, op) {
    if (!op.scopes?.length || !t.scope_requirements?.all_of?.length) return null;
    const m = clone(t); m.scope_requirements.all_of[0].any_of = [...(m.scope_requirements.all_of[0].any_of ?? []), 'https://www.googleapis.com/auth/not.a.real.scope'];
    return [m, 'scope_not_accepted', undefined];
  },
};

const out = {};
for (const [kind, mutate] of Object.entries(MUTATIONS)) {
  let tried = 0, caught = 0, cleanBefore = 0;
  const misses = [];
  for (const [tk, list] of Object.entries(matches)) {
    const spec = loadSpec(tk);
    const ops = new Map(spec.ops.map((o) => [o.id, o]));
    for (const m of list) {
      if (!m.op || !(m.how === 'score' || m.confidence === 'high')) continue;
      if (rnd() > 0.5) continue; // half the pairs, so different kinds see different tools
      const t = tools.get(m.slug), op = ops.get(m.op);
      const r = mutate(t, op);
      if (!r) continue;
      const [mt, want, param] = r;
      const hit = (fs) => fs.some((f) => f.kind === want && (param === undefined || f.param === param));
      if (hit(diffPair(tk, t, op))) continue; // already reported before mutating: can't tell
      cleanBefore++;
      tried++;
      if (hit(diffPair(tk, mt, op))) caught++;
      else if (misses.length < 5) misses.push(`${m.slug}${param ? '.' + param : ''}`);
      if (tried >= 150) break;
    }
    if (tried >= 150) break;
  }
  out[kind] = { planted: tried, caught, recall: tried ? +(caught / tried).toFixed(3) : null, misses };
  console.log(kind.padEnd(22), `planted ${tried}`.padEnd(13), `caught ${caught}`.padEnd(11), tried ? `${(caught / tried * 100).toFixed(1)}%` : '', misses.length ? `misses: ${misses.join(', ')}` : '');
}
fs.writeFileSync('data/partb/recall.json', JSON.stringify({ at: new Date().toISOString(), kinds: out }, null, 1));
