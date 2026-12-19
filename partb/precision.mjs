// Precision per finding kind, from the hand labels.   node partb/precision.mjs
import fs from 'node:fs';
import { KINDS } from './diff.mjs';
import { SOURCES } from './specs.mjs';
import { LABELS, defaultFor } from './labels.mjs';
const { findings } = JSON.parse(fs.readFileSync('data/partb/findings.json', 'utf8'));
const rows = {};
const split = { tuning: { real: 0, fp: 0, unclear: 0, findings: 0 }, heldOut: { real: 0, fp: 0, unclear: 0, findings: 0 }, round2: { real: 0, fp: 0, unclear: 0, findings: 0 } };
const unlabeled = [];
for (const f of findings) {
  if (KINDS[f.kind].coverage) continue;
  const l = LABELS[`${f.kind}|${f.tool}|${f.param ?? ''}`] ?? defaultFor(f);
  const r = (rows[f.kind] ??= { findings: 0, real: 0, fp: 0, unclear: 0 });
  r.findings++;
  if (!l) unlabeled.push(`${f.kind}|${f.tool}|${f.param ?? ''}`);
  else r[l[0]]++;
  const sp = split[SOURCES[f.toolkit]?.heldOut === 'round2' ? 'round2' : SOURCES[f.toolkit]?.heldOut ? 'heldOut' : 'tuning'];
  sp.findings++;
  if (l) sp[l[0]]++;
  f.label = l?.[0] ?? null;
  f.label_note = l?.[1] ?? null;
}
let R = 0, F = 0, U = 0, N = 0;
for (const [k, r] of Object.entries(rows)) {
  const p = r.real + r.fp ? r.real / (r.real + r.fp) : null;
  r.precision = p == null ? null : +p.toFixed(3);
  R += r.real; F += r.fp; U += r.unclear; N += r.findings;
  console.log(k.padEnd(24), String(r.findings).padStart(4), `real ${r.real} fp ${r.fp} unclear ${r.unclear}`, p == null ? '' : `precision ${(p * 100).toFixed(0)}%`);
}
console.log(`\nall drift findings ${N}: real ${R}, fp ${F}, unclear ${U}; precision ${(R / (R + F) * 100).toFixed(1)}% (unclear counted as wrong: ${(R / (R + F + U) * 100).toFixed(1)}%)`);
for (const [k, r] of Object.entries(split)) console.log(`${k.padEnd(8)} ${r.findings} findings: real ${r.real} fp ${r.fp} unclear ${r.unclear}; precision ${(r.real / Math.max(1, r.real + r.fp) * 100).toFixed(1)}%`);
if (unlabeled.length) console.log('unlabeled:', unlabeled);
fs.writeFileSync('data/partb/precision.json', JSON.stringify({ at: new Date().toISOString(), split, kinds: rows, real: R, fp: F, unclear: U, findings: N }, null, 1));
fs.writeFileSync('data/partb/findings.json', JSON.stringify({ ...JSON.parse(fs.readFileSync('data/partb/findings.json', 'utf8')), findings }, null, 1));
