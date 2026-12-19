// Does healing work? Take every tool that failed in Part A, heal it, convert it with Composio's own
// provider package, and send it to the provider's API.
//   node --env-file=.env.local --env-file=.env src/heal-check.mjs openai   -> data/heal-openai.json
import fs from 'node:fs';
import { tools } from './catalog.mjs';
import { heal, safeName } from './heal.mjs';
import { PROVIDERS, usage } from './providers.mjs';

const provider = process.argv[2] ?? 'openai';
const p = PROVIDERS[provider];
const report = JSON.parse(fs.readFileSync(`data/report-${provider}.json`, 'utf8'));
const failing = new Map(report.failingTools.map(([slug, tk, cause]) => [slug, cause]));
const dry = process.argv.includes('--dry');

const results = [];
const queue = [];
const send = async (items) => {
  for (let a = 0; ; a++) {
    const r = await p.send(items.map((x, i) => ({ name: `t${i}`, schema: x.schema })));
    if (r.ok) return null;
    if (r.retry && a < 8) { await new Promise((ok) => setTimeout(ok, 2000 * 2 ** a)); continue; }
    return r.error;
  }
};
const check = async (items) => {
  const err = await send(items);
  if (!err) return items.map((x) => ({ ...x, accepted: true }));
  if (items.length === 1) return [{ ...items[0], accepted: false, apiError: err.slice(0, 300) }];
  const m = items.length >> 1;
  return [...(await check(items.slice(0, m))), ...(await check(items.slice(m)))];
};
const flush = async (force) => {
  while (queue.length >= 64 || (force && queue.length)) {
    const batch = queue.splice(0, 64);
    results.push(...(dry ? batch.map((x) => ({ ...x, accepted: null })) : await check(batch)));
  }
};

for await (const raw of tools()) {
  if (!failing.has(raw.slug)) continue;
  const h = await heal(raw);
  const base = { slug: raw.slug, toolkit: raw.toolkit?.slug, cause: failing.get(raw.slug), fixes: h.fixes.map((f) => f.kind), exact: h.fixes.every((f) => f.exact) };
  if (!h.healed) { results.push({ ...base, accepted: false, sdkError: h.error }); continue; }
  let schema;
  try { schema = await p.convert(h.tool); } catch (e) { results.push({ ...base, accepted: false, sdkError: String(e.message).slice(0, 300) }); continue; }
  const nameOk = /^[A-Za-z0-9_-]{1,128}$/.test(safeName(raw.slug, provider));
  queue.push({ ...base, schema, nameOk });
  await flush(false);
}
await flush(true);
for (const r of results) delete r.schema;
const ok = results.filter((r) => (dry ? !r.sdkError : r.accepted) && r.nameOk !== false).length;
if (dry) for (const r of results) r.accepted = !r.sdkError;
const byCause = {};
for (const r of results) {
  const c = (byCause[r.cause.slice(0, 90)] ??= { tools: 0, fixed: 0 });
  c.tools++; if (r.accepted) c.fixed++;
}
const summary = { at: new Date().toISOString(), provider, failingBefore: failing.size, fixedNow: ok, exactFixes: results.filter((r) => r.accepted && r.exact).length, inputTokens: usage.input, byCause, stillFailing: results.filter((r) => !r.accepted).map((r) => [r.slug, r.sdkError ?? r.apiError]) };
fs.writeFileSync(`data/heal-${provider}.json`, JSON.stringify(summary, null, 1));
console.log(`${provider}: ${ok} of ${failing.size} failing tools now accepted (${summary.exactFixes} with exact fixes), ${usage.input} input tokens`);
for (const [c, v] of Object.entries(byCause)) console.log(`  ${String(v.fixed).padStart(5)}/${String(v.tools).padEnd(5)} ${c}`);
