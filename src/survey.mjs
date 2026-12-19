// Count which JSON Schema features appear in tool input schemas across the catalog.
// These are the shapes provider conversions most often get wrong.
//   node src/survey.mjs > data/survey.json

import { tools as catalog } from './catalog.mjs';

const seen = new Set();
let tools = 0, dupes = 0, deprecated = 0, noAuth = 0;
const toolkits = new Set();
const has = {}; // feature -> tools using it
const example = {}; // feature -> one tool slug
const mark = (f, slug) => { has[f] = (has[f] ?? 0) + 1; example[f] ??= slug; };
const props = [];
const depths = [];

function walk(s, d, found) {
  if (!s || typeof s !== 'object') return d;
  let max = d;
  for (const k of ['anyOf', 'oneOf', 'allOf']) if (Array.isArray(s[k])) {
    found.add(k);
    if (k === 'anyOf' && s[k].filter((b) => b && (b.type === 'object' || b.properties)).length >= 2) found.add('anyOf with 2+ object branches');
    if (s[k].some((b) => b?.type === 'null')) found.add(`${k} with null branch`);
  }
  if (s.$ref) found.add('$ref');
  if (s.$defs || s.definitions) found.add('$defs');
  if (s.nullable === true) found.add('nullable: true (OpenAPI)');
  if (Array.isArray(s.type)) found.add('type array');
  if (s.format) found.add(`format`);
  if (s.pattern) found.add('pattern');
  if (s.enum) found.add('enum');
  if (s.const !== undefined) found.add('const');
  if (s.default !== undefined) found.add('default');
  if (s.minimum !== undefined || s.maximum !== undefined) found.add('minimum/maximum');
  if (s.minLength !== undefined || s.maxLength !== undefined) found.add('minLength/maxLength');
  if (s.minItems !== undefined || s.maxItems !== undefined) found.add('minItems/maxItems');
  if (s.additionalProperties && typeof s.additionalProperties === 'object') found.add('additionalProperties schema');
  if (s.type === 'object' && !s.properties && !s.additionalProperties && d > 0) found.add('free-form nested object');
  if (s.type === 'array' && !s.items) found.add('array without items');
  if (s.not) found.add('not');
  if (s.if) found.add('if/then');
  if (s.patternProperties) found.add('patternProperties');
  if (s.properties) for (const v of Object.values(s.properties)) max = Math.max(max, walk(v, d + 1, found));
  if (s.items) max = Math.max(max, walk(s.items, d + 1, found));
  for (const k of ['anyOf', 'oneOf', 'allOf']) for (const b of s[k] ?? []) max = Math.max(max, walk(b, d, found));
  if (s.additionalProperties && typeof s.additionalProperties === 'object') max = Math.max(max, walk(s.additionalProperties, d + 1, found));
  return max;
}

for await (const t of catalog()) {
  const key = `${t.slug}@${t.version}`;
  if (seen.has(key)) { dupes++; continue; }
  seen.add(key);
  tools++;
  toolkits.add(t.toolkit?.slug);
  if (t.is_deprecated) deprecated++;
  if (t.no_auth) noAuth++;
  const s = t.input_parameters ?? {};
  const found = new Set();
  if (!s.properties || Object.keys(s.properties).length === 0) found.add('no parameters');
  if (s.type !== 'object') found.add('root not type: object');
  depths.push(walk(s, 0, found));
  props.push(Object.keys(s.properties ?? {}).length);
  for (const f of found) mark(f, t.slug);
}

const pct = (n) => Math.round((n / tools) * 1000) / 10;
props.sort((a, b) => a - b);
depths.sort((a, b) => a - b);
const out = {
  tools, dupes, toolkits: toolkits.size, deprecated, noAuth,
  params: { median: props[props.length >> 1], p99: props[Math.floor(props.length * 0.99)], max: props.at(-1) },
  depth: { median: depths[depths.length >> 1], p99: depths[Math.floor(depths.length * 0.99)], max: depths.at(-1) },
  features: Object.fromEntries(Object.entries(has).sort((a, b) => b[1] - a[1]).map(([f, n]) => [f, { tools: n, pct: pct(n), example: example[f] }])),
};
console.log(JSON.stringify(out, null, 2));
