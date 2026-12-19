// The library behind the CLI and the MCP server: load tools, check them, heal them, look up drift.
// Checks are offline by default (Composio's own conversion plus the providers' published rules,
// all verified against the live APIs in Part A); `live: true` also asks the provider APIs.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { heal, safeName } from './heal.mjs';
import { PROVIDERS } from './providers.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const PROVIDER_IDS = ['openai', 'anthropic', 'gemini'];

const NAME_RULES = {
  openai: /^[A-Za-z0-9_-]{1,128}$/,
  anthropic: /^[A-Za-z0-9_-]{1,128}$/,
  gemini: /^[A-Za-z_][A-Za-z0-9_.:-]{0,127}$/,
};

/** Load tools by toolkit slug and/or tool slugs: from Composio's API when COMPOSIO_API_KEY is set, else the local catalog. */
export async function loadTools({ toolkit, slugs = [], source } = {}) {
  const want = new Set(slugs.map((s) => s.toUpperCase()));
  const useApi = source === 'api' || (source !== 'local' && process.env.COMPOSIO_API_KEY);
  if (useApi) {
    const { Composio } = await import('@composio/core');
    const cl = new Composio({ allowTracking: false }).getClient();
    const out = [];
    let cursor;
    do {
      const r = await cl.tools.list({ limit: 1000, ...(toolkit ? { toolkit_slug: toolkit } : {}), ...(want.size && !toolkit ? { tool_slugs: [...want].join(',') } : {}), ...(cursor ? { cursor } : {}) });
      out.push(...r.items);
      cursor = r.next_cursor;
    } while (cursor);
    return out.filter((t) => !want.size || want.has(t.slug));
  }
  const { tools } = await import('./catalog.mjs');
  const out = [];
  for await (const t of tools(path.join(ROOT, 'data/raw/tools.jsonl'))) {
    if ((toolkit && (t.toolkit?.slug ?? t.toolkit) === toolkit) || want.has(t.slug)) out.push(t);
  }
  return out;
}

const walk = (n, fn) => {
  if (Array.isArray(n)) return n.forEach((x) => walk(x, fn));
  if (!n || typeof n !== 'object') return;
  fn(n);
  Object.values(n).forEach((v) => walk(v, fn));
};

/** Rules the provider APIs enforce on a converted schema, without calling them. */
function staticProblems(provider, schema) {
  const out = [];
  if (provider !== 'gemini') {
    const root = ['anyOf', 'oneOf', 'allOf', 'enum', 'const', 'not'].filter((k) => k in schema);
    if (root.length || schema.type !== 'object') out.push({ kind: 'root_shape', message: `the API refuses ${root.join('/') || `type ${schema.type}`} at the top level` });
  }
  if (provider === 'openai') {
    walk(schema, (n) => {
      if (typeof n.pattern === 'string' && /\\[pP]\{/.test(n.pattern)) out.push({ kind: 'regex_dialect', message: `OpenAI can't read ${n.pattern.slice(0, 60)}` });
      if (typeof n.pattern === 'string' && /\(\?<[A-Za-z]/.test(n.pattern)) out.push({ kind: 'regex_dialect', message: `OpenAI rejects named groups in ${n.pattern.slice(0, 60)}` });
      for (const k of ['minimum', 'maximum']) if (typeof n[k] === 'number' && Math.abs(n[k]) >= 2 ** 53) out.push({ kind: 'number_too_large', message: `${k} ${n[k]}` });
    });
  }
  return out;
}

/** Check one raw tool for each provider. Returns { slug, ok, problems: [{provider, kind, message}] }. */
export async function checkTool(raw, { providers = PROVIDER_IDS, live = false } = {}) {
  const problems = [];
  for (const p of providers) {
    if (!NAME_RULES[p].test(raw.slug)) problems.push({ provider: p, kind: 'name', message: `${p} refuses the function name ${raw.slug}` });
    let schema;
    try {
      schema = await PROVIDERS[p].convert(raw);
    } catch (e) {
      problems.push({ provider: p, kind: 'sdk_throws', message: `Composio's SDK throws before sending: ${String(e.message).slice(0, 240)}` });
      continue;
    }
    for (const x of staticProblems(p, schema)) problems.push({ provider: p, ...x });
    if (live && !problems.some((x) => x.provider === p)) {
      const r = await PROVIDERS[p].send([{ name: 't0', schema }]);
      if (!r.ok) problems.push({ provider: p, kind: 'api_rejects', message: r.error.slice(0, 300) });
    }
  }
  return { slug: raw.slug, toolkit: raw.toolkit?.slug ?? raw.toolkit, ok: problems.length === 0, problems };
}

/** Heal one raw tool and re-check it. */
export async function healTool(raw, opts = {}) {
  const h = await heal(raw);
  const after = h.healed ? await checkTool({ ...h.tool, slug: h.name }, opts) : null;
  return { slug: raw.slug, declareAs: h.name, healed: h.healed && after.ok, fixes: h.fixes, remaining: after?.problems ?? [{ kind: 'unhealable', message: h.error }], tool: h.tool };
}

/** Part B findings for a toolkit or tool, from the last drift report. */
export function drift({ toolkit, slug } = {}) {
  const file = path.join(ROOT, 'data/partb/report.json');
  if (!fs.existsSync(file)) return { error: 'no drift report: run the Part B pipeline (see README)' };
  const r = JSON.parse(fs.readFileSync(file, 'utf8'));
  const findings = r.findings.filter((f) => (!toolkit || f.toolkit === toolkit) && (!slug || f.tool === slug.toUpperCase()));
  return {
    covered: toolkit ? r.toolkits[toolkit] ?? null : Object.keys(r.toolkits),
    precisionHeldOut: r.eval.heldOutFrozen,
    findings: findings.map(({ id, kind, severity, tool, param, tool_value, vendor_value, method, path: p, docs, fix, label }) => ({ id, kind, severity, tool, param, tool_value, vendor_value, endpoint: `${method} ${p}`, docs, fix, label })),
  };
}

export { safeName };
