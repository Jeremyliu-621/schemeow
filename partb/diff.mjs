// Compare each matched (Composio tool, vendor operation) pair and emit findings.
//
//   node partb/diff.mjs            -> data/partb/findings.json
//
// Only pairs matched with confidence are compared: decisive score matches and "high" judgments.
// Every finding carries the tool's value, the vendor's value and where the vendor's value comes from,
// so a reviewer can check it in under a minute.

import fs from 'node:fs';
import { loadSpec, SOURCES } from './specs.mjs';
import { norm, opParams } from './match.mjs';

export const KINDS = {
  readonly_but_writes: { severity: 'high', title: 'Marked read-only, but the endpoint changes data' },
  delete_not_destructive: { severity: 'medium', title: 'Deletes data, but not marked destructive' },
  destructive_but_reads: { severity: 'low', title: 'Marked destructive, but the endpoint only reads' },
  deprecated_endpoint: { severity: 'high', title: 'Wraps an endpoint the vendor has deprecated' },
  enum_invalid: { severity: 'high', title: 'Offers values the API does not accept' },
  enum_missing: { severity: 'medium', title: 'Leaves out values the API accepts' },
  limit_too_high: { severity: 'high', title: 'Allows a larger value than the API accepts' },
  limit_too_low: { severity: 'medium', title: 'Caps a value below what the API accepts' },
  type_mismatch: { severity: 'medium', title: 'Argument type differs from the API' },
  required_missing: { severity: 'high', title: 'API requires an argument the tool treats as optional' },
  unknown_param: { severity: 'low', title: 'Argument the endpoint does not have', coverage: true },
  scope_not_accepted: { severity: 'medium', title: 'Lists an OAuth scope the endpoint does not accept' },
  deprecated_param: { severity: 'low', title: 'Exposes an argument the vendor has deprecated' },
  missing_param: { severity: 'low', title: 'Doesn’t expose an argument the API supports', coverage: true },
};

const READ_VERBS = /(^|[._-])(get|list|search|quer(y|ies)|batchget|count|export|preview|render|lookup|check|validate|retrieve|watch|stop|getbatch|download|fetch|bulkfetch|read|execute_read|evaluate)/i;

// Align tool argument names to operation parameter names.
function align(tool, op) {
  const tp = Object.keys(tool.input_parameters?.properties ?? {});
  const ops = opParams(op);
  const byNorm = new Map(ops.map((p) => [norm(p), p]));
  const map = new Map();
  // Exact (normalized) names first, then common renames: `tasklist_id` -> `tasklist`, `message_ids` -> `ids`,
  // `messageIds` -> `ids`. A vendor parameter is used at most once.
  const stem = (p) => norm(p).replace(/(id|ids)$/, '');
  const used = new Set();
  for (const p of tp) if (byNorm.has(norm(p)) && !used.has(byNorm.get(norm(p)))) (map.set(p, byNorm.get(norm(p))), used.add(byNorm.get(norm(p))));
  for (const p of tp) {
    if (map.has(p)) continue;
    const cand = ops.filter((o) => !used.has(o) && (norm(o) === stem(p) || (/ids?$/i.test(p) && norm(o) === norm(p).replace(/^.*?(ids?)$/, '$1'))));
    if (cand.length === 1) (map.set(p, cand[0]), used.add(cand[0]));
  }
  // `message_id` -> `id`: a single unmatched path parameter named id, and a single unmatched *_id argument.
  const pathLeft = ops.filter((p) => op.params[p].in === 'path' && !used.has(p));
  const idLeft = tp.filter((p) => !map.has(p) && /_?id$/i.test(p));
  // Also `subscription_id` -> `subscription_exposed_id`, `id` -> `promotion_code`: one id-like argument left
  // and one path parameter left can only be each other.
  if (pathLeft.length === 1 && idLeft.length === 1) map.set(idLeft[0], pathLeft[0]);
  return map;
}

const simpleType = (t) => (t === 'number' ? 'integer' : t);

export function diffPair(toolkit, tool, op, opts = {}) {
  const { faithful = false } = opts;
  const out = [];
  const add = (kind, extra) => out.push({ kind, severity: KINDS[kind].severity, toolkit, tool: tool.slug, op: op.id, method: op.method, path: op.path, ...extra });
  const tags = new Set(tool.tags ?? []);
  const props = tool.input_parameters?.properties ?? {};
  const required = new Set(tool.input_parameters?.required ?? []);
  const map = align(tool, op);

  // Behaviour hints vs HTTP method.
  const verb = `${op.id.split(/[./]/).pop().replace(/([a-z])([A-Z])/g, '$1_$2')}_${op.path.split('/').filter((x) => x && !x.startsWith('{')).pop() ?? ''}`;
  if (tags.has('readOnlyHint') && (['DELETE', 'PATCH', 'PUT'].includes(op.method) || (op.method === 'POST' && !READ_VERBS.test(verb) && !/search|query|graphql/i.test(op.path))))
    add('readonly_but_writes', { tool_value: 'readOnlyHint', vendor_value: `${op.method} ${op.path}` });
  if (op.method === 'DELETE' && !tags.has('destructiveHint') && !tags.has('readOnlyHint')) add('delete_not_destructive', { tool_value: [...tags].filter((t) => /Hint$/.test(t)).join(', ') || 'no hints', vendor_value: `DELETE ${op.path}` });
  if (op.method === 'GET' && tags.has('destructiveHint')) add('destructive_but_reads', { tool_value: 'destructiveHint', vendor_value: `GET ${op.path}` });

  // A tool Composio already marks deprecated is fine.
  if (op.deprecated && !tool.is_deprecated && tool.deprecated !== true) add('deprecated_endpoint', { vendor_value: 'deprecated: true' });

  for (const [tp, vp] of map) {
    const t = props[tp] ?? {};
    const v = op.params[vp];
    const tEnum = t.enum ?? t.items?.enum;
    const live = v.enum?.filter((_, i) => !v.enumDeprecated?.[i]);
    if (tEnum && v.enum) {
      const bad = tEnum.filter((x) => x != null && !v.enum.includes(x));
      // Vendors sometimes say in prose that a listed value doesn't work for this method
      // ("The `rejected` enum value isn't supported for this method"). Respect that.
      const ruledOut = (x) => (v.description ?? '').split(/(?<=\.)\s/).some((sent) => sent.includes(String(x)) && /isn't supported|not supported|can't set|cannot be set|can't be set|deprecated/i.test(sent));
      const missing = (live ?? []).filter((x) => x !== '' && !tEnum.includes(x) && !/unspecified$/i.test(String(x)) && !ruledOut(x));
      if (bad.length) add('enum_invalid', { param: tp, vendor_param: vp, tool_value: bad, vendor_value: v.enum });
      if (missing.length) add('enum_missing', { param: tp, vendor_param: vp, tool_value: tEnum, vendor_value: missing });
    }
    if (t.maximum != null && v.maximum != null && t.maximum !== v.maximum)
      add(t.maximum > v.maximum ? 'limit_too_high' : 'limit_too_low', { param: tp, vendor_param: vp, tool_value: `maximum ${t.maximum}`, vendor_value: `maximum ${v.maximum}` });
    if (t.minimum != null && v.minimum != null && t.minimum < v.minimum) add('limit_too_high', { param: tp, vendor_param: vp, tool_value: `minimum ${t.minimum}`, vendor_value: `minimum ${v.minimum}` });
    const tt = simpleType(t.type ?? t.anyOf?.map((x) => x.type).find((x) => x && x !== 'null'));
    const vt = simpleType(v.type);
    // Query arrays are often sent comma-joined; an object body field may be a JSON string in a wrapper. Skip those pairs.
    // Google sends 64-bit integers as JSON strings, so `string` is right for them.
    const scalarQuery = v.in === 'query' && ['string', 'integer', 'boolean'].includes(tt) && ['string', 'integer', 'boolean'].includes(vt);
    const fileField = tt === 'object' && (v.format === 'binary' || /^(file|pic|content|attachment|image)$/i.test(vp));
    // Form-encoded bodies send every value as text: 1 and "1", a JSON array and its string, are the same.
    // A string with an enum still has to be one of the values, so that stays a finding.
    const formText = v.form && ((vt === 'string' && !v.enum) || (tt === 'string' && ['integer', 'boolean'].includes(vt)));
    const benign = scalarQuery || formText || fileField || (tt === 'string' && (vt === 'array' || vt === 'object')) || (tt === 'array' && vt === 'string' && v.in === 'query') || (tt === 'string' && /int64/.test(v.format ?? ''));
    // Path parameters are interpolated into the URL, where "123" and 123 are the same.
    // Compare against every type the vendor allows (Stripe's trial_end is a timestamp or "now").
    const vts = (v.types?.length ? v.types : [v.type]).map(simpleType);
    if (tt && vt && !vts.includes(tt) && !benign && v.in !== 'path') add('type_mismatch', { param: tp, vendor_param: vp, tool_value: tt, vendor_value: vt });
    // A wrapper may fill a required value itself (a generated UUID, a fetched SHA); when the tool says so,
    // treating it as optional is deliberate.
    const fills = /auto|automatic|if (not provided|omitted|unspecified)|defaults? to|will be (fetched|generated)|sent as null|fetched for you|either this|required unless|or `?\w+`? must be provided|\bomit\b|set to null when/i.test(`${t.description ?? ''}`);
    if (v.required && !required.has(tp) && t.default === undefined && v.in !== 'path' && !fills) add('required_missing', { param: tp, vendor_param: vp, tool_value: 'optional, no default', vendor_value: `required (${v.in})` });
    if (v.deprecated) add('deprecated_param', { param: tp, vendor_param: vp, vendor_value: 'deprecated: true' });
  }

  // Arguments with no counterpart, only judged for tools that are clearly 1:1 wrappers.
  const coverage = map.size / Math.max(1, Object.keys(props).length);
  if (faithful && coverage >= 0.75 && Object.keys(props).length >= 3) {
    // composio_* arguments are Composio's own plumbing, not API arguments.
    for (const tp of Object.keys(props)) if (!map.has(tp) && !/^composio_/.test(tp)) add('unknown_param', { param: tp, tool_value: tp, vendor_value: `not a parameter of ${op.id}` });
  }
  if (coverage >= 0.75) {
    const exposed = new Set(map.values());
    const missing = opParams(op).filter((p) => !exposed.has(p) && !op.params[p].readOnly && !op.params[p].deprecated && op.params[p].in !== 'header');
    if (missing.length) add('missing_param', { tool_value: `${map.size} of ${opParams(op).length} parameters`, vendor_value: missing.slice(0, 12) });
  }

  // OAuth scopes (Google publishes accepted scopes per method).
  // Composio's scope_requirements say: for each group, any one listed scope is enough. A listed scope the
  // method doesn't accept means a user connected with only that scope passes Composio's check and then
  // gets a 403 from the vendor.
  if (op.scopes?.length && !opts.otherScopeSystem) {
    const accepted = new Set(op.scopes);
    const groups = (tool.scope_requirements?.all_of?.map((g) => g.any_of ?? []) ?? (tool.scopes?.length ? [tool.scopes] : []))
      .map((g) => g.map((s) => (typeof s === 'string' ? s : (s.all_of ?? []).find((x) => accepted.has(x)) ?? (s.all_of ?? []).join(' + '))));
    // A tool may call several endpoints and list a group per call: compare only the group that belongs to
    // this endpoint, i.e. the one sharing the most scopes with it.
    const best = groups.map((g) => [g, g.filter((s) => accepted.has(s)).length]).sort((a, b) => b[1] - a[1])[0];
    const bad = best && best[1] > 0 || groups.length === 1 ? (best?.[0] ?? []).filter((s) => !accepted.has(s)) : [];
    if (bad.length) add('scope_not_accepted', { tool_value: bad, vendor_value: op.scopes });
  }
  return out;
}

if (process.argv[1]?.endsWith('diff.mjs')) {
  const matches = JSON.parse(fs.readFileSync('data/partb/matches.json', 'utf8'));
  const tools = new Map(fs.readFileSync('data/partb/tools.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((t) => [t.slug, t]));
  const findings = [];
  const coverage = {};
  for (const [tk, list] of Object.entries(matches)) {
    const spec = loadSpec(tk);
    const ops = new Map(spec.ops.map((o) => [o.id, o]));
    // GraphQL-based tools can't be compared against a REST spec: their enums and arguments follow the GraphQL schema.
    const isGraphQL = (slug) => /GRAPH_?QL/.test(slug) || tools.get(slug)?.tags?.includes('graphql') || /\bGraphQL\b/.test(tools.get(slug)?.description ?? '');
    if (SOURCES[tk].stale) {
      coverage[tk] = { tools: list.length, compared: 0, unmatched: list.filter((m) => !m.op).length, spec: spec.label, version: spec.version, ops: spec.ops.length, skipped: `spec is stale: ${SOURCES[tk].stale}` };
      continue;
    }
    const confident = list.filter((m) => m.op && (m.how === 'score' || m.confidence === 'high') && !isGraphQL(m.slug));
    coverage[tk] = { tools: list.length, compared: confident.length, unmatched: list.filter((m) => !m.op).length, spec: spec.label, version: spec.version, ops: spec.ops.length };
    // Does this toolkit copy the vendor's parameter names? If nearly every argument of its tools is a
    // vendor parameter, an argument that isn't one is worth reporting. Otherwise the tools are
    // hand-written wrappers with convenience arguments, and "unknown argument" would be noise.
    let same = 0, all = 0;
    for (const m of confident) {
      const t = tools.get(m.slug), o = ops.get(m.op);
      const names = new Set(opParams(o).map(norm));
      for (const p of Object.keys(t.input_parameters?.properties ?? {})) (all++, names.has(norm(p)) && same++);
    }
    const faithful = all > 0 && same / all >= 0.9;
    coverage[tk].faithful = +(same / Math.max(1, all)).toFixed(3);
    // Does the toolkit use the same OAuth scope names as the spec? Trello's Composio tools use classic
    // scopes (read, write) while the spec lists Atlassian granular ones (read:board:trello). If most of
    // the toolkit's scopes appear nowhere in the spec, the two use different scope systems: don't compare.
    const universe = new Set(spec.ops.flatMap((o) => o.scopes ?? []));
    const used = confident.flatMap((m) => (tools.get(m.slug).scope_requirements?.all_of ?? []).flatMap((g) => (g.any_of ?? []).filter((x) => typeof x === 'string')));
    const known = used.filter((x) => universe.has(x)).length;
    const otherScopeSystem = universe.size > 0 && used.length > 0 && known / used.length < 0.5;
    if (otherScopeSystem) coverage[tk].scopes = `not compared: ${known}/${used.length} of the toolkit's scopes appear in the spec`;
    for (const m of confident) findings.push(...diffPair(tk, tools.get(m.slug), ops.get(m.op), { faithful, otherScopeSystem }));
  }
  findings.forEach((f, i) => (f.id = `F${String(i + 1).padStart(4, '0')}`));
  fs.writeFileSync('data/partb/findings.json', JSON.stringify({ at: new Date().toISOString(), coverage, findings }, null, 1));
  const by = {};
  for (const f of findings) (by[f.kind] ??= {})[f.toolkit] = (by[f.kind][f.toolkit] ?? 0) + 1;
  console.log(coverage);
  for (const [k, v] of Object.entries(by)) console.log(k.padEnd(24), Object.values(v).reduce((a, b) => a + b, 0), JSON.stringify(v));
}
