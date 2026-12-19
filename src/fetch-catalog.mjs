// Download every tool schema in the Composio catalog to data/raw/tools.jsonl (one tool per line).
// Resumable: the cursor is saved after each page. Read-only; needs COMPOSIO_API_KEY.
//   node --env-file=.env.local src/fetch-catalog.mjs

import { Composio } from '@composio/core';
import fs from 'node:fs';

const OUT = 'data/raw/tools.jsonl';
const STATE = 'data/raw/cursor.json';
const cl = new Composio().getClient();

let { cursor = null, pages = 0, tools = 0 } = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, 'utf8')) : {};
if (!cursor && fs.existsSync(OUT)) fs.rmSync(OUT);

while (true) {
  let r;
  for (let attempt = 0; ; attempt++) {
    try {
      r = await cl.tools.list({ limit: 1000, ...(cursor ? { cursor } : {}) });
      break;
    } catch (e) {
      if (attempt >= 4) throw e;
      console.error(`page ${pages + 1} failed (${e.message.slice(0, 80)}), retrying`);
      await new Promise((ok) => setTimeout(ok, 2000 * 2 ** attempt));
    }
  }
  fs.appendFileSync(OUT, r.items.map((t) => JSON.stringify(t)).join('\n') + '\n');
  pages++;
  tools += r.items.length;
  cursor = r.next_cursor ?? null;
  fs.writeFileSync(STATE, JSON.stringify({ cursor, pages, tools, total: r.total_items }));
  if (pages % 10 === 0 || !cursor) console.log(`${pages} pages, ${tools}/${r.total_items} tools`);
  if (!cursor || r.items.length === 0) break;
}
fs.writeFileSync(STATE, JSON.stringify({ done: true, pages, tools, at: new Date().toISOString() }));
console.log('done', tools);
