// The self-healing loop: re-check toolkits, notice what newly broke, heal it, and tell someone only
// when it matters.
//
//   tool-conformance watch exa github slack [--notify] [--send]
//
// State lives in data/watch/state.json. Each run compares with the last one:
//   - a tool that broke since last run is an event;
//   - if it heals, the event carries the fixes (and the healed definition is saved);
//   - an event is "important" when a tool can't be healed, or when a whole toolkit would fail to load.
// Alerts go to the console and data/watch/alerts.jsonl. With --notify they are also posted to
// WATCH_WEBHOOK_URL (an iMessage/Slack bridge, say), but only with --send; otherwise it's a dry run.

import fs from 'node:fs';
import { checkTool, healTool, loadTools } from './lib.mjs';

const DIR = 'data/watch';

export async function watch(toolkits, { notify = false, send = false, log = console.log } = {}) {
  fs.mkdirSync(`${DIR}/healed`, { recursive: true });
  const stateFile = `${DIR}/state.json`;
  const prev = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, 'utf8')) : { tools: {} };
  const next = { at: new Date().toISOString(), tools: { ...prev.tools } };
  const events = [];
  for (const tk of toolkits) {
    const tools = await loadTools({ toolkit: tk });
    const broken = [];
    for (const t of tools) {
      const r = await checkTool(t);
      const key = r.problems.map((p) => `${p.provider}:${p.kind}`).sort().join(',');
      const was = prev.tools[t.slug];
      next.tools[t.slug] = key;
      if (!r.ok) broken.push(t.slug);
      if (r.ok || was === key) continue; // healthy, or already known and unchanged
      const h = await healTool(t);
      if (h.healed) fs.writeFileSync(`${DIR}/healed/${t.slug}.json`, JSON.stringify({ declareAs: h.declareAs, fixes: h.fixes, tool: h.tool }, null, 1));
      events.push({ toolkit: tk, slug: t.slug, new: was === undefined ? 'first seen broken' : was === '' ? 'newly broken' : 'broken differently', problems: r.problems, healed: h.healed, fixes: h.fixes.map((f) => `${f.kind}${f.exact ? '' : ' (looser)'}`) });
    }
    // The SDK refuses the whole toolkit when any one tool throws.
    const sdkDown = broken.length && events.some((e) => e.toolkit === tk && e.problems.some((p) => p.kind === 'sdk_throws'));
    for (const e of events.filter((e) => e.toolkit === tk)) e.important = !e.healed || !!sdkDown;
    log(`${tk}: ${tools.length} tools, ${broken.length} broken, ${events.filter((e) => e.toolkit === tk).length} new`);
  }
  fs.writeFileSync(stateFile, JSON.stringify(next, null, 1));
  for (const e of events) fs.appendFileSync(`${DIR}/alerts.jsonl`, JSON.stringify({ at: next.at, ...e }) + '\n');

  const important = events.filter((e) => e.important);
  if (important.length) {
    const byTk = Object.groupBy(important, (e) => e.toolkit);
    const text = Object.entries(byTk).map(([tk, es]) => {
      const healed = es.filter((e) => e.healed).length;
      const why = [...new Set(es.flatMap((e) => e.problems.map((p) => p.kind)))].join(', ');
      return `${tk}: ${es.length} tool${es.length > 1 ? 's' : ''} broke (${why}).${es.some((e) => e.problems.some((p) => p.kind === 'sdk_throws')) ? ` tools.get('${tk}') throws for everyone.` : ''} Healed ${healed}/${es.length}${healed ? '; fixed definitions in data/watch/healed' : ''}.`;
    }).join('\n');
    log(`\nALERT\n${text}`);
    if (notify) {
      const url = process.env.WATCH_WEBHOOK_URL;
      if (send && url) {
        const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
        log(`sent to webhook: ${r.status}`);
      } else log(`[dry run] would post to ${url ? 'WATCH_WEBHOOK_URL' : '(WATCH_WEBHOOK_URL not set)'}; add --send to send`);
    }
  }
  return { events, important: important.length };
}
