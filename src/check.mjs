// Check 1: does a provider's API accept each tool exactly as Composio's provider package wraps it?
//   node --env-file=.env.local --env-file=.env src/check.mjs <anthropic|gemini|openai> [--limit N] [--batch 64]
//
// - Converts with the provider's own wrapTool (src/convert.mjs), so we test what users send.
// - Deduplicates by converted schema; results are cached in data/<provider>.jsonl, so reruns resume.
// - Sends many tools per request, renamed t0..tN (names are checked separately); a rejected batch is
//   split in half until the bad schema is alone.
// - Tools the SDK can't convert at all go to data/<provider>-sdk-throws.jsonl.

import fs from 'node:fs';
import { tools } from './catalog.mjs';
import { hash } from './convert.mjs';
import { PROVIDERS, usage } from './providers.mjs';

const name = process.argv[2];
const p = PROVIDERS[name];
if (!p) throw new Error(`usage: check.mjs <${Object.keys(PROVIDERS).join('|')}>`);
const arg = (k, d) => (process.argv.includes(k) ? Number(process.argv[process.argv.indexOf(k) + 1]) : d);
const LIMIT = arg('--limit', Infinity);
const BATCH = arg('--batch', p.batch ?? 64);

const OUT = `data/${name}.jsonl`;
const THROWS = `data/${name}-sdk-throws.jsonl`;
const done = new Set(fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).hash) : []);
const out = fs.createWriteStream(OUT, { flags: 'a' });
const throwsOut = fs.createWriteStream(THROWS);

let requests = 0, rejected = 0, checked = 0;
const started = Date.now();

async function send(items) {
  for (let attempt = 0; ; attempt++) {
    requests++;
    const r = await p.send(items.map((x, i) => ({ name: `t${i}`, schema: x.schema })));
    if (r.ok) return null;
    if (r.retry) {
      if (attempt > 10) throw new Error(`gave up: ${r.error.slice(0, 200)}`);
      await new Promise((ok) => setTimeout(ok, Math.min(60_000, 2000 * 2 ** attempt)));
      continue;
    }
    return r.error;
  }
}

async function check(items) {
  const err = await send(items);
  if (!err) return items.map((x) => ({ ...x, ok: true }));
  if (items.length === 1) return [{ ...items[0], ok: false, error: err.replace(/\s+/g, ' ').slice(0, 600) }];
  const mid = items.length >> 1;
  return [...(await check(items.slice(0, mid))), ...(await check(items.slice(mid)))];
}

const queue = new Map();
async function flush(force) {
  while (queue.size >= BATCH || (force && queue.size)) {
    const items = [...queue.values()].slice(0, BATCH);
    for (const x of items) queue.delete(x.hash);
    for (const r of await check(items)) {
      checked++;
      if (!r.ok) rejected++;
      out.write(JSON.stringify({ hash: r.hash, ok: r.ok, error: r.error, example: r.example, toolkit: r.toolkit }) + '\n');
    }
    if (checked % (BATCH * 20) < BATCH) {
      const min = (Date.now() - started) / 60000;
      console.log(`${checked} checked, ${rejected} rejected, ${requests} requests, ${(checked / min).toFixed(0)}/min`);
    }
  }
}

let fresh = 0;
for await (const raw of tools()) {
  let schema;
  try {
    schema = await p.convert(raw);
  } catch (e) {
    throwsOut.write(JSON.stringify({ slug: raw.slug, toolkit: raw.toolkit?.slug, error: e.name, message: String(e.message).slice(0, 300) }) + '\n');
    continue;
  }
  const h = hash(schema);
  if (done.has(h) || queue.has(h)) continue;
  if (fresh++ >= LIMIT) break;
  queue.set(h, { hash: h, schema, example: raw.slug, toolkit: raw.toolkit?.slug });
  await flush(false);
}
await flush(true);
out.end();
throwsOut.end();
console.log(`done: ${checked} checked this run, ${rejected} rejected, ${requests} requests, ${usage.input} input tokens (passing requests), ${((Date.now() - started) / 60000).toFixed(1)} min`);
