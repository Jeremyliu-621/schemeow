// Print findings with the evidence a reviewer needs: tool description, the argument's description on both
// sides, the vendor's docs link. Used to label findings by hand (partb/labels.json).
//   node partb/sheet.mjs <kind> [n] [seed]
import fs from 'node:fs';
import { loadSpec } from './specs.mjs';
const [kind, n = '15', seed = '1'] = process.argv.slice(2);
const { findings } = JSON.parse(fs.readFileSync('data/partb/findings.json', 'utf8'));
const tools = new Map(fs.readFileSync('data/partb/tools.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((t) => [t.slug, t]));
let L = findings.filter((f) => f.kind === kind);
// Deterministic shuffle so a sample can be reproduced.
let s = Number(seed);
const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
L = L.map((f) => [rnd(), f]).sort((a, b) => a[0] - b[0]).map((x) => x[1]).slice(0, Number(n));
const specs = {};
for (const f of L) {
  const op = (specs[f.toolkit] ??= loadSpec(f.toolkit)).ops.find((o) => o.id === f.op);
  const t = tools.get(f.tool);
  const tp = f.param ? t.input_parameters.properties[f.param] : null;
  const vp = f.vendor_param ? op.params[f.vendor_param] : null;
  console.log(`\n## ${f.id} ${f.tool} -> ${f.op} (${op.method} ${op.path})`);
  console.log(`tool: ${t.description.slice(0, 260)}`);
  if (tp) console.log(`tool.${f.param}: ${JSON.stringify(tp).slice(0, 300)}`);
  if (vp) console.log(`vendor.${f.vendor_param}: ${JSON.stringify({ ...vp, description: vp.description?.slice(0, 200) }).slice(0, 400)}`);
  console.log(`finding: ${JSON.stringify(f.tool_value)?.slice(0, 200)} | ${JSON.stringify(f.vendor_value)?.slice(0, 300)}`);
  if (op.docs) console.log(`docs: ${op.docs}`);
}
