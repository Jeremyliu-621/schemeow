// Build src/data/specimens.json: a few real broken tools, the exact error each one gets,
// and what src/heal.mjs turns it into. The landing page shows these side by side.
//   node web/scripts/specimens.mjs        (from the repo root; reads the local catalog)

import fs from 'node:fs';
import { loadTools } from '../../src/lib.mjs';
import { heal } from '../../src/heal.mjs';

const PICKS = [
  { slug: 'EXA_CANCEL_WEBSET', app: 'Exa', reason: 'sdk' },
  { slug: 'BAMBOOHR_UPLOAD_EMPLOYEE_FILE', app: 'BambooHR', reason: 'shape' },
  { slug: 'BEATRA_MCP_BEATRA.ASSETS.UPLOAD', app: 'Beatra', reason: 'name' },
];

const errors = {};
for (const p of ['openai', 'anthropic']) {
  const r = JSON.parse(fs.readFileSync(`data/report-${p}.json`, 'utf8'));
  for (const [slug, , raw] of r.failingTools) (errors[slug] ??= {})[p] = raw;
}

const tools = await loadTools({ slugs: PICKS.map((p) => p.slug), source: 'local' });
const out = [];
for (const pick of PICKS) {
  const raw = tools.find((t) => t.slug === pick.slug);
  if (!raw) throw new Error(`not in catalog: ${pick.slug}`);
  const h = await heal(raw);
  out.push({
    ...pick,
    description: raw.description,
    before: raw.input_parameters,
    after: h.tool.input_parameters,
    name: h.name ?? raw.slug,
    fixes: h.fixes,
    healed: h.healed,
    errors: errors[pick.slug] ?? {},
  });
  console.log(pick.slug, h.healed, h.fixes.map((f) => f.kind));
}
fs.writeFileSync('web/src/data/specimens.json', JSON.stringify(out, null, 1));
