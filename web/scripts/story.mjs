// Builds web/src/data/story.json: real per-provider check results for the landing page's
// three example tools (before and after healing), plus real MCP and drift output it replays.
// Run from the repo root: node web/scripts/story.mjs
import { writeFileSync } from 'node:fs';
import { PROVIDER_IDS, checkTool, healTool, loadTools, drift } from '../../src/lib.mjs';

const SLUGS = ['EXA_CANCEL_WEBSET', 'BAMBOOHR_UPLOAD_EMPLOYEE_FILE', 'BEATRA_MCP_BEATRA.ASSETS.UPLOAD'];
const tools = await loadTools({ slugs: SLUGS, source: 'local' });
const out = { specimens: {}, mcp: {}, drift: null };
for (const t of tools) {
  const before = await checkTool(t, { providers: PROVIDER_IDS });
  const h = await healTool(t, { providers: PROVIDER_IDS });
  const after = h.tool ? await checkTool({ ...h.tool, slug: h.declareAs }, { providers: PROVIDER_IDS }) : null;
  out.specimens[t.slug] = { before, healed: h.healed, declareAs: h.declareAs, fixes: h.fixes, after };
}
const exa = await loadTools({ toolkit: 'exa', source: 'local' });
const res = [];
for (const t of exa) res.push(await checkTool(t, { providers: PROVIDER_IDS }));
const broken = res.filter((r) => !r.ok);
let healed = 0;
for (const t of exa) {
  if ((await checkTool(t, { providers: PROVIDER_IDS })).ok) continue;
  if ((await healTool(t, { providers: PROVIDER_IDS })).healed) healed++;
}
out.mcp = { checked: res.length, broken: broken.length, first: broken[0], healed };
out.drift = drift({ slug: 'GITHUB_SEARCH_CODE' });
writeFileSync('web/src/data/story.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1).slice(0, 6000));
