// Do the suggested fixes work? Apply each finding's JSON Patch to the tool and re-run the checker on
// the same (tool, endpoint) pair: the finding must be gone, and no new finding may appear.
//   node partb/verify-fixes.mjs   -> data/partb/fix-verification.json
import fs from 'node:fs';
import { diffPair } from './diff.mjs';
import { loadSpec } from './specs.mjs';

export function applyPatch(doc, patch) {
  const out = structuredClone(doc);
  for (const { op, path, value } of patch) {
    const keys = path.split('/').slice(1).map((k) => k.replace(/~1/g, '/').replace(/~0/g, '~'));
    const last = keys.pop();
    let node = out;
    for (const k of keys) node = node[k] ??= {};
    if (op === 'remove') Array.isArray(node) ? node.splice(Number(last), 1) : delete node[last];
    else if (op === 'add' && Array.isArray(node)) last === '-' ? node.push(value) : node.splice(Number(last), 0, value);
    else node[last] = value;
    // Removing a property also removes it from `required`.
    if (op === 'remove' && keys.at(-1) === 'properties') {
      const parent = keys.slice(0, -1).reduce((n, k) => n[k], out);
      if (Array.isArray(parent.required)) parent.required = parent.required.filter((x) => x !== last);
    }
  }
  return out;
}

if (process.argv[1]?.endsWith('verify-fixes.mjs')) {
  const r = JSON.parse(fs.readFileSync('data/partb/report.json', 'utf8'));
  const { findings: all } = JSON.parse(fs.readFileSync('data/partb/findings.json', 'utf8'));
  const tools = new Map(fs.readFileSync('data/partb/tools.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((t) => [t.slug, t]));
  const specs = {};
  const key = (f) => `${f.kind === 'param_removed' ? 'unknown_param' : f.kind}|${f.param ?? ''}`;
  const stats = {};
  for (const f of r.findings.filter((f) => f.fix?.length)) {
    const spec = (specs[f.toolkit] ??= loadSpec(f.toolkit));
    const op = spec.ops.find((o) => o.id === f.op);
    const tool = tools.get(f.tool);
    const faithful = all.some((x) => x.toolkit === f.toolkit && x.kind === 'unknown_param');
    const before = diffPair(f.toolkit, tool, op, { faithful });
    const after = diffPair(f.toolkit, applyPatch(tool, f.fix), op, { faithful });
    const gone = !after.some((x) => key(x) === key(f));
    const added = after.filter((x) => !before.some((y) => key(y) === key(x)));
    const s = (stats[f.kind] ??= { fixes: 0, resolved: 0, introduced: 0 });
    s.fixes++; if (gone) s.resolved++; s.introduced += added.length;
  }
  console.table(stats);
  fs.writeFileSync('data/partb/fix-verification.json', JSON.stringify({ at: new Date().toISOString(), kinds: stats }, null, 1));
}
