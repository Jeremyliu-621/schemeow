// Check 1 for Gemini: does the Gemini API accept each tool exactly as Composio's GoogleProvider
// wraps it? Sends many declarations per request (maxOutputTokens 1), splits a rejected batch in
// half until the bad schema is alone, and caches results by schema hash so reruns resume.
//   node --env-file=.env.local src/check-gemini.mjs [--limit N] [--batch 64]
//
// Tools are renamed t0..tN inside a request, so the name rule (no leading digit) is measured
// separately and doesn't hide schema problems. Descriptions are dropped from the top level to save
// tokens; descriptions inside the schema stay.

import fs from 'node:fs';
import { GoogleGenAI } from '@google/genai';
import { tools } from './catalog.mjs';
import { forGemini, hash } from './convert.mjs';

const arg = (k, d) => (process.argv.includes(k) ? Number(process.argv[process.argv.indexOf(k) + 1]) : d);
const LIMIT = arg('--limit', Infinity);
const BATCH = arg('--batch', 64);
const MODEL = process.env.GEMINI_MODEL ?? 'gemini-flash-lite-latest';
const OUT = 'data/gemini.jsonl';

const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY, apiVersion: 'v1beta' });
const done = new Set(fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).hash) : []);
const out = fs.createWriteStream(OUT, { flags: 'a' });

let requests = 0, rejected = 0, checked = 0;
const started = Date.now();

async function send(items) {
  for (let attempt = 0; ; attempt++) {
    requests++;
    try {
      await ai.models.generateContent({
        model: MODEL,
        contents: 'ok',
        config: { maxOutputTokens: 1, tools: [{ functionDeclarations: items.map((x, i) => ({ name: `t${i}`, parametersJsonSchema: x.schema })) }] },
      });
      return null;
    } catch (e) {
      let msg = String(e.message);
      try { msg = JSON.parse(msg).error?.message ?? msg; } catch {}
      const status = e.status ?? Number(/"code":\s*(\d+)/.exec(String(e.message))?.[1]);
      if (status === 429 || status === 503 || status === 500) {
        if (attempt > 8) throw new Error(`gave up after rate limits: ${msg.slice(0, 200)}`);
        await new Promise((r) => setTimeout(r, Math.min(60_000, 3000 * 2 ** attempt)));
        continue;
      }
      if (status === 400) return msg;
      throw new Error(`unexpected ${status}: ${msg.slice(0, 300)}`);
    }
  }
}

/** Returns per-item results, splitting on rejection until each bad schema is isolated. */
async function check(items) {
  const err = await send(items);
  if (!err) return items.map((x) => ({ ...x, ok: true }));
  if (items.length === 1) return [{ ...items[0], ok: false, error: err.replace(/\s+/g, ' ').slice(0, 600) }];
  const mid = items.length >> 1;
  return [...(await check(items.slice(0, mid))), ...(await check(items.slice(mid)))];
}

const queue = new Map(); // hash -> { hash, schema, example }
async function flush(force) {
  while (queue.size >= BATCH || (force && queue.size)) {
    const items = [...queue.values()].slice(0, BATCH);
    for (const x of items) queue.delete(x.hash);
    for (const r of await check(items)) {
      checked++;
      if (!r.ok) rejected++;
      out.write(JSON.stringify({ hash: r.hash, ok: r.ok, error: r.error, example: r.example, uses: r.uses }) + '\n');
    }
    if (checked % (BATCH * 10) < BATCH) {
      const min = (Date.now() - started) / 60000;
      console.log(`${checked} schemas checked, ${rejected} rejected, ${requests} requests, ${(checked / min).toFixed(0)}/min`);
    }
  }
}

let seen = 0;
const uses = new Map();
for await (const raw of tools()) {
  let d;
  try {
    d = await forGemini(raw);
  } catch {
    continue; // the SDK can't convert it at all: see check-sdk.mjs
  }
  const h = hash(d.parametersJsonSchema);
  uses.set(h, (uses.get(h) ?? 0) + 1);
  if (done.has(h) || queue.has(h)) continue;
  if (seen++ >= LIMIT) break;
  queue.set(h, { hash: h, schema: d.parametersJsonSchema, example: raw.slug });
  await flush(false);
}
await flush(true);
out.end();
console.log(`done: ${checked} schemas checked this run, ${rejected} rejected, ${requests} requests, ${((Date.now() - started) / 60000).toFixed(1)} min`);
