// Run every catalog tool through the SDK conversion Composio uses for Gemini and its default OpenAI
// provider (prepareJsonSchemaObjectPolicy). Tools that make the SDK throw go to data/sdk-throws.jsonl.
//   node src/check-sdk.mjs
import fs from 'node:fs';
import { tools } from './catalog.mjs';
import { forGemini, hash } from './convert.mjs';
let n = 0; const schemas = new Set(); const t0 = Date.now(); const errs = {}; const ex = {}; const tks = {};
const out = fs.createWriteStream('data/sdk-throws.jsonl');
for await (const t of tools()) { n++;
  try { const d = await forGemini(t); schemas.add(hash(d.parametersJsonSchema)); }
  catch (e) { const k = `${e.name}: ${e.reason ?? ''} ${e.keyword ?? ''}`.trim(); errs[k] = (errs[k] ?? 0) + 1; ex[k] ??= `${t.slug}: ${e.message.slice(0, 200)}`; (tks[k] ??= new Set()).add(t.toolkit.slug);
    out.write(JSON.stringify({ slug: t.slug, toolkit: t.toolkit.slug, version: t.version, error: e.name, reason: e.reason, keyword: e.keyword, path: e.path, message: e.message.slice(0, 300) }) + '\n'); } }
out.end();
console.log({ n, uniqueSchemas: schemas.size, sec: (Date.now() - t0) / 1000 });
for (const k in errs) console.log(errs[k], 'tools in', tks[k].size, 'toolkits:', k, '\n   e.g.', ex[k]);
