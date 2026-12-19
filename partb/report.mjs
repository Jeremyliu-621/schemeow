// Collect Part B's results into one file for the site and the write-up.
//   node partb/report.mjs   -> data/partb/report.json
import fs from 'node:fs';
import { KINDS } from './diff.mjs';
import { SOURCES, loadSpec } from './specs.mjs';
const read = (f) => JSON.parse(fs.readFileSync(`data/partb/${f}`, 'utf8'));
const { coverage, findings } = read('findings.json');
const precision = read('precision.json');
const frozen = read('precision-frozen.json');
const frozen2 = read('precision-round2-frozen.json');
const recall = read('recall.json');
const history = read('stripe-history.json');

const docs = {};
for (const tk of Object.keys(coverage)) for (const o of loadSpec(tk).ops) docs[`${tk}|${o.id}`] = o.docs;

const kinds = { ...KINDS, param_removed: { severity: 'high', title: 'Sends an argument the vendor removed in a newer API version' } };
const drift = findings.filter((f) => !KINDS[f.kind].coverage).map((f) => ({ ...f, docs: docs[`${f.toolkit}|${f.op}`] ?? null }));
// Stripe arguments that older API versions had: dated, real drift rather than "unknown argument".
for (const [key, h] of Object.entries(history.args)) {
  if (!h.last_version_with_it) continue;
  const f = findings.find((x) => x.kind === 'unknown_param' && `${x.tool}|${x.param}` === key);
  if (!f) continue;
  drift.push({ ...f, kind: 'param_removed', severity: 'high', vendor_value: `last in API ${h.last_version_with_it}; gone by ${history.versions.find((v, i, a) => a[i + 1] === h.last_version_with_it) ?? 'the next version'}`, label: 'real', label_note: 'found by diffing tagged Stripe specs', docs: docs[`stripe|${f.op}`] ?? null });
}
// A suggested fix for each finding, as an RFC 6902 JSON Patch against the tool's catalog definition.
const catalog = new Map(fs.readFileSync('data/partb/tools.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((t) => [t.slug, t]));
const ptr = (...k) => '/' + k.map((x) => String(x).replace(/~/g, '~0').replace(/\//g, '~1')).join('/');
function fixFor(f) {
  const t = catalog.get(f.tool);
  const prop = f.param ? t?.input_parameters?.properties?.[f.param] : null;
  const enumKey = prop?.enum ? ['enum'] : prop?.items?.enum ? ['items', 'enum'] : null;
  const tags = t?.tags ?? [];
  switch (f.kind) {
    case 'enum_invalid': return enumKey && [{ op: 'replace', path: ptr('input_parameters', 'properties', f.param, ...enumKey), value: (prop.enum ?? prop.items.enum).filter((v) => !f.tool_value.includes(v)) }];
    case 'enum_missing': return enumKey && [{ op: 'replace', path: ptr('input_parameters', 'properties', f.param, ...enumKey), value: [...(prop.enum ?? prop.items.enum), ...f.vendor_value] }];
    case 'required_missing': return t?.input_parameters?.required ? [{ op: 'add', path: ptr('input_parameters', 'required', '-'), value: f.param }] : [{ op: 'add', path: ptr('input_parameters', 'required'), value: [f.param] }];
    case 'type_mismatch': return [{ op: 'replace', path: ptr('input_parameters', 'properties', f.param, 'type'), value: f.vendor_value }];
    case 'deprecated_param': case 'param_removed': return [{ op: 'remove', path: ptr('input_parameters', 'properties', f.param) }];
    case 'readonly_but_writes': return [{ op: 'replace', path: ptr('tags'), value: [...tags.filter((x) => x !== 'readOnlyHint'), 'updateHint'] }];
    case 'delete_not_destructive': return [{ op: 'replace', path: ptr('tags'), value: [...new Set([...tags, 'destructiveHint'])] }];
    case 'scope_not_accepted': {
      const groups = t?.scope_requirements?.all_of ?? [];
      return groups.flatMap((g, i) => (g.any_of ?? []).some((s) => f.tool_value.includes(s)) ? [{ op: 'replace', path: ptr('scope_requirements', 'all_of', i, 'any_of'), value: (g.any_of ?? []).filter((s) => !f.tool_value.includes(s)).concat(f.vendor_value.filter((s) => !(g.any_of ?? []).includes(s)).slice(0, 1)) }] : []);
    }
    case 'deprecated_endpoint': return [{ op: 'add', path: ptr('is_deprecated'), value: true }];
    default: return null;
  }
}
for (const f of drift) f.fix = f.label === 'fp' ? null : fixFor(f) ?? null;

const sevRank = { high: 0, medium: 1, low: 2 };
drift.sort((a, b) => sevRank[a.severity] - sevRank[b.severity] || a.kind.localeCompare(b.kind) || a.tool.localeCompare(b.tool));
drift.forEach((f, i) => (f.id = `D${String(i + 1).padStart(3, '0')}`));

const byKind = {};
for (const f of drift) {
  const k = (byKind[f.kind] ??= { kind: f.kind, title: kinds[f.kind].title, severity: kinds[f.kind].severity, count: 0, real: 0, fp: 0, unclear: 0, toolkits: {} });
  k.count++; if (f.label) k[f.label]++;
  k.toolkits[f.toolkit] = (k.toolkits[f.toolkit] ?? 0) + 1;
}
const toolkits = Object.fromEntries(Object.entries(coverage).map(([tk, c]) => [tk, { ...c, heldOut: SOURCES[tk].heldOut ?? false, findings: drift.filter((f) => f.toolkit === tk).length, toolsWithFindings: new Set(drift.filter((f) => f.toolkit === tk).map((f) => f.tool)).size }]));
const report = {
  at: new Date().toISOString(),
  totals: {
    toolkits: Object.keys(coverage).length,
    tools: Object.values(coverage).reduce((a, c) => a + c.tools, 0),
    compared: Object.values(coverage).reduce((a, c) => a + c.compared, 0),
    findings: drift.length,
    toolsWithFindings: new Set(drift.map((f) => f.tool)).size,
    high: drift.filter((f) => f.severity === 'high').length,
  },
  eval: {
    heldOutFrozen: frozen.split.heldOut,
    round2Frozen: frozen2.split.round2,
    fixes: fs.existsSync('data/partb/fix-verification.json') ? read('fix-verification.json').kinds : null,
    tuningFrozen: frozen.split.tuning,
    after: precision.split,
    recall: recall.kinds,
  },
  kinds: Object.values(byKind).sort((a, b) => sevRank[a.severity] - sevRank[b.severity] || b.count - a.count),
  toolkits,
  coverageOnly: { missing_param: findings.filter((f) => f.kind === 'missing_param').length, unknown_param: findings.filter((f) => f.kind === 'unknown_param').length },
  stripeVersions: history.versions,
  findings: drift,
};
fs.writeFileSync('data/partb/report.json', JSON.stringify(report, null, 1));
console.log(report.totals, report.kinds.map((k) => `${k.kind} ${k.count}`).join(', '));
