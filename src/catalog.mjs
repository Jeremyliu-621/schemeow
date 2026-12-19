// Stream tools from data/raw/tools.jsonl. Splits on "\n" only: some schemas contain Unicode line
// separators inside regex patterns, which node:readline treats as line breaks.
import fs from 'node:fs';

export async function* tools(file = 'data/raw/tools.jsonl') {
  let rest = '';
  for await (const chunk of fs.createReadStream(file, { encoding: 'utf8', highWaterMark: 1 << 20 })) {
    const parts = (rest + chunk).split('\n');
    rest = parts.pop();
    for (const p of parts) if (p) yield JSON.parse(p);
  }
  if (rest) yield JSON.parse(rest);
}
