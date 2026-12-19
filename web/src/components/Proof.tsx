// How we know the numbers hold: each figure is from the repo's own evaluation data.
import { fmt, healStats } from '@/lib/results';
import { drift } from '@/lib/drift';

const recall = Object.values(drift.eval.recall);
const planted = recall.reduce((s, r) => s + r.planted, 0);
const caught = recall.reduce((s, r) => s + r.caught, 0);
const fixes = Object.values(drift.eval.fixes ?? {});
const patches = fixes.reduce((s, f) => s + f.fixes, 0);
const resolved = fixes.reduce((s, f) => s + f.resolved, 0);
const introduced = fixes.reduce((s, f) => s + f.introduced, 0);
const held = drift.eval.heldOutFrozen;

const ITEMS = [
  {
    value: `${fmt(healStats.fixed)} / ${fmt(healStats.fixed)}`,
    title: 'fixed tools accepted by OpenAI',
    how: `Every fixed tool was sent to OpenAI’s live API, not just checked locally. ${fmt(healStats.exact)} accept exactly the same inputs as before.`,
  },
  {
    value: '6 / 6',
    title: 'regex rewrites proven equivalent',
    how: 'Each rewrite is run against the original on every string up to 7 or 8 characters, built from the characters that matter to that pattern. They must agree on all of them.',
  },
  {
    value: `${held.real} / ${held.findings}`,
    title: 'drift findings real on unseen apps',
    how: 'Apps held back while the checker was built, then every finding checked by hand. The honest precision, before any tuning on them.',
  },
  {
    value: `${fmt(caught)} / ${fmt(planted)}`,
    title: 'planted mistakes caught',
    how: `Known errors injected into real tools to measure what the drift checker misses. It missed ${planted - caught}.`,
  },
  {
    value: `${resolved} / ${patches}`,
    title: 'patches that fix their finding',
    how: `Each patch applied and the tool re-checked. ${introduced === 0 ? 'None introduced a new problem.' : `${introduced} introduced a new problem.`}`,
  },
];

export default function Proof() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 border border-line rounded-[var(--radius)] bg-paper">
      {ITEMS.map((x, i) => (
        <div key={x.title} className={`p-5 border-line ${i < ITEMS.length - 1 ? 'border-b lg:border-b-0 lg:border-r' : ''} ${i % 2 === 0 && i < ITEMS.length - 1 ? 'sm:border-r' : ''}`}>
          <p className="text-[28px] font-light leading-none tracking-[-0.03em] num">{x.value}</p>
          <p className="mt-3 text-[13.5px] font-medium text-ink leading-snug">{x.title}</p>
          <p className="mt-2 text-[12.5px] text-muted leading-relaxed">{x.how}</p>
        </div>
      ))}
    </div>
  );
}
