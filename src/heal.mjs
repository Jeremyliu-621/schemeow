// Heal a catalog tool so Composio's SDK can load it and OpenAI, Anthropic and Gemini accept it.
//
//   import { heal } from './heal.mjs'
//   const { tool, fixes, healed } = await heal(rawTool)
//
// Every fix keeps the tool callable with the same arguments, and every fix that loosens a schema
// (a dropped regex, merged branches) writes what was dropped into a description, so the model still
// sees the rule and the vendor's API still enforces it. Fixes are listed in `fixes` so a developer
// or an agent can see exactly what changed.
//
// The SDK itself is the oracle: the tool is run through @composio/core's own conversion, and each
// error it throws says which pattern or keyword to fix next.

import { REWRITES } from './rewrites.mjs';
import { AnthropicProvider } from '@composio/anthropic';
import { OpenAIProvider } from '@composio/core';
import { GoogleProvider } from '@composio/google';
import { sdkTool } from './convert.mjs';

// The SDK checks patterns when a provider package wraps the tool, so the oracle is every provider's
// own conversion.
const WRAPPERS = { openai: new OpenAIProvider(), anthropic: new AnthropicProvider(), gemini: new GoogleProvider() };
export async function convertAll(tool) {
  const t = await sdkTool(tool);
  for (const w of Object.values(WRAPPERS)) w.wrapTool(t);
}

const clone = (x) => structuredClone(x);
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

function walk(node, fn, path = '') {
  if (Array.isArray(node)) return node.forEach((x, i) => walk(x, fn, `${path}[${i}]`));
  if (!isObj(node)) return;
  fn(node, path);
  for (const [k, v] of Object.entries(node)) walk(v, fn, path ? `${path}.${k}` : k);
}

const note = (node, text) => {
  node.description = node.description ? `${node.description} ${text}` : text;
};

// Rules OpenAI enforces beyond JSON Schema itself (verified against the API in Part A).
const OPENAI_MAX = 2 ** 53; // larger numeric literals: "a numeric value in the function parameters is too large"

/** Pattern-level fixes. `bad` is a pattern string the SDK refused, or a predicate. */
function fixPatterns(schema, bad, fixes, why) {
  let n = 0;
  walk(schema, (node, path) => {
    if (typeof node.pattern !== 'string' || !bad(node.pattern)) return;
    const known = REWRITES.find((r) => r.original === node.pattern);
    if (known) {
      fixes.push({ kind: 'regex_rewritten', path, from: node.pattern, to: known.rewrite, why, exact: true });
      node.pattern = known.rewrite;
    } else {
      fixes.push({ kind: 'regex_moved_to_description', path, from: node.pattern, why, exact: false });
      note(node, `Must match the regular expression ${node.pattern}.`);
      delete node.pattern;
    }
    n++;
  });
  return n;
}

/** anyOf/oneOf/allOf at the root: merge into one object schema the providers accept. */
function flattenRoot(schema, fixes) {
  const key = ['anyOf', 'oneOf', 'allOf'].find((k) => Array.isArray(schema[k]));
  if (!key) return schema;
  const branches = schema[key].filter(isObj);
  const objects = branches.filter((b) => b.type === 'object' || b.properties);
  const rules = branches.filter((b) => !(b.type === 'object' || b.properties));
  const out = { ...schema, type: 'object', properties: { ...(schema.properties ?? {}) } };
  delete out[key];
  const req = [];
  for (const b of objects) {
    for (const [k, v] of Object.entries(b.properties ?? {})) out.properties[k] ??= v;
    req.push(new Set(b.required ?? []));
  }
  // allOf: every branch applies, so its required names all stay required.
  // anyOf/oneOf: only names every branch requires stay required; the rest become optional, and the
  // branch structure goes into the description so the model still knows the combinations.
  const required = new Set(schema.required ?? []);
  if (key === 'allOf') req.forEach((s) => s.forEach((x) => required.add(x)));
  else if (req.length) [...req[0]].filter((x) => req.every((s) => s.has(x))).forEach((x) => required.add(x));
  if (required.size) out.required = [...required];
  const describe = (b, i) => b.description ?? (b.required?.length ? `option ${i + 1}: provide ${b.required.join(', ')}` : `option ${i + 1}`);
  const sentences = [];
  if (key !== 'allOf' && objects.length > 1) sentences.push(`Provide ${key === 'oneOf' ? 'exactly one' : 'at least one'} of these combinations: ${objects.map(describe).join('; ')}.`);
  for (const r of rules) {
    // allOf if/then rules (204 SAP tools): "when operation is get, also provide entity_set and keys".
    const ifProps = r.if?.properties ?? {};
    const cond = Object.entries(ifProps).map(([k, v]) => `${k} is ${JSON.stringify(v.const ?? v.enum ?? v)}`).join(' and ');
    if (cond && r.then?.required?.length) sentences.push(`When ${cond}, also provide ${r.then.required.join(', ')}.`);
    else sentences.push(`Also: ${JSON.stringify(r).slice(0, 300)}.`);
  }
  if (sentences.length) note(out, sentences.join(' '));
  fixes.push({ kind: 'root_combinator_merged', path: '', from: `${key} of ${branches.length}`, to: 'one object schema', why: 'OpenAI and Anthropic refuse anyOf/oneOf/allOf at the top level', exact: key === 'allOf' && rules.length === 0 });
  return out;
}

/** `not`, `enum` and `const` at the root: OpenAI refuses them; state the rule in words instead. */
function rootRules(schema, fixes) {
  if (isObj(schema.not)) {
    const n = schema.not;
    const nullable = Object.entries(n.properties ?? {}).filter(([, v]) => v?.type === 'null').map(([k]) => k);
    const text = n.required?.length
      ? `Don't provide ${n.required.join(' and ')} together.`
      : nullable.length
        ? `Provide at least one of ${nullable.join(', ')}.`
        : `Arguments must not match ${JSON.stringify(n).slice(0, 300)}.`;
    note(schema, text);
    fixes.push({ kind: 'root_not_described', path: '', from: JSON.stringify(n).slice(0, 200), to: text, why: 'OpenAI refuses `not` at the top level', exact: false });
    delete schema.not;
  }
  for (const k of ['enum', 'const']) if (k in schema) (fixes.push({ kind: 'root_keyword_removed', path: '', from: k, why: `OpenAI refuses ${k} at the top level`, exact: false }), delete schema[k]);
}

/** Fixes that need no oracle: known provider rules. */
function staticFixes(schema, fixes) {
  rootRules(schema, fixes);
  // Named groups (?<name>…) match exactly like (?:…); OpenAI's regex dialect doesn't take them.
  walk(schema, (node, path) => {
    if (typeof node.pattern === 'string' && /\(\?<[A-Za-z]/.test(node.pattern)) {
      const to = node.pattern.replace(/\(\?<[A-Za-z][A-Za-z0-9_]*>/g, '(?:');
      fixes.push({ kind: 'regex_named_groups_removed', path, from: node.pattern, to, why: 'OpenAI rejects named groups', exact: true });
      node.pattern = to;
    }
  });
  walk(schema, (node, path) => {
    if (path && '$schema' in node) {
      fixes.push({ kind: 'nested_schema_keyword_removed', path, from: node.$schema, why: 'the SDK only allows $schema at the root', exact: true });
      delete node.$schema;
    }
    for (const k of ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum']) {
      if (typeof node[k] === 'number' && Math.abs(node[k]) >= OPENAI_MAX) {
        fixes.push({ kind: 'huge_bound_removed', path, from: `${k} ${node[k]}`, why: 'OpenAI rejects numbers this large; the bound is beyond 64-bit anyway', exact: true });
        delete node[k];
      }
    }
  });
  // OpenAI can't read \p{…} classes.
  fixPatterns(schema, (p) => /\\[pP]\{/.test(p), fixes, 'OpenAI rejects \\p{…} regex classes');
}

/** Unresolved local $refs become open schemas. */
function fixRef(schema, ref, fixes) {
  walk(schema, (node, path) => {
    if (node.$ref !== ref) return;
    fixes.push({ kind: 'broken_ref_opened', path, from: ref, why: 'the reference points nowhere', exact: false });
    delete node.$ref;
    note(node, `(Schema ${ref.split('/').pop()} is missing from the tool definition.)`);
  });
}

/**
 * Recursive $defs (a filter that contains filters) crash the SDK's normalizer. Break each cycle at its
 * back edge: the inner reference becomes an open object, and its description says what it was.
 */
function breakCycles(schema, fixes) {
  const defs = schema.$defs ?? schema.definitions;
  if (!isObj(defs)) return 0;
  const prefix = schema.$defs ? '#/$defs/' : '#/definitions/';
  let n = 0;
  const visit = (node, stack, path) => {
    if (Array.isArray(node)) return node.forEach((x, i) => visit(x, stack, `${path}[${i}]`));
    if (!isObj(node)) return;
    if (typeof node.$ref === 'string' && node.$ref.startsWith(prefix)) {
      const name = node.$ref.slice(prefix.length);
      if (stack.includes(name)) {
        fixes.push({ kind: 'recursion_cut', path, from: node.$ref, why: 'self-referencing schemas overflow the SDK', exact: false });
        delete node.$ref;
        node.type = 'object';
        note(node, `(Same shape as ${name}, nested.)`);
        n++;
        return;
      }
      if (defs[name] && stack.length < 12) visit(defs[name], [...stack, name], `${prefix}${name}`);
    }
    for (const [k, v] of Object.entries(node)) if (k !== '$defs' && k !== 'definitions') visit(v, stack, path ? `${path}.${k}` : k);
  };
  visit(schema, [], '');
  for (const [name, d] of Object.entries(defs)) visit(d, [name], `${prefix}${name}`);
  return n;
}

/** Provider-safe function name. Returns the name to declare; keep a map back to the slug. */
export function safeName(slug, provider = 'openai') {
  let n = slug.replace(/[^A-Za-z0-9_-]/g, '_');
  if (provider === 'gemini' && !/^[A-Za-z_]/.test(n)) n = `_${n}`;
  return n.slice(0, 128);
}

/**
 * Heal one raw catalog tool (the shape GET /api/v3/tools returns).
 * Returns { tool, fixes, healed, error }: `healed` is true when the SDK now converts it.
 */
export async function heal(raw, { maxRounds = 25 } = {}) {
  const tool = clone(raw);
  const fixes = [];
  tool.input_parameters = flattenRoot(tool.input_parameters ?? { type: 'object', properties: {} }, fixes);
  staticFixes(tool.input_parameters, fixes);
  const name = safeName(tool.slug);
  if (name !== tool.slug) fixes.push({ kind: 'name_made_safe', path: '', from: tool.slug, to: name, why: 'OpenAI and Anthropic allow only letters, digits, _ and - in function names', exact: true });

  for (let round = 0; round < maxRounds; round++) {
    try {
      await convertAll(tool);
      return { tool, fixes, healed: true, name };
    } catch (e) {
      const msg = String(e.message);
      const pat = /Invalid pattern regular expression "((?:[^"\\]|\\.)*)" at/.exec(msg);
      if (pat) {
        const p = JSON.parse(`"${pat[1]}"`);
        const why = msg.split(': ').pop();
        if (fixPatterns(tool.input_parameters, (x) => x === p, fixes, `Composio's SDK refuses it: ${why}`)) continue;
      }
      if (/Maximum call stack|normalization exceeds/.test(msg) && breakCycles(tool.input_parameters, fixes)) continue;
      const ref = /Unresolved JSON Schema reference "([^"]+)"/.exec(msg);
      if (ref) {
        fixRef(tool.input_parameters, ref[1], fixes);
        continue;
      }
      return { tool, fixes, healed: false, name, error: msg.slice(0, 300) };
    }
  }
  return { tool, fixes, healed: false, name, error: 'too many rounds' };
}
