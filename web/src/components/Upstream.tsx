'use client';

// Where each broken tool would be fixed for good, inside Composio: the catalog data, the SDK's
// loading behaviour, or the provider adapters. Counts are the healer's causes (heal.json);
// the regex pair is the first entry of src/rewrites.mjs, and the tester runs both live.

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import { APP_HEALTH, fmt, healStats } from '@/lib/results';

const WHOLE = Object.values(APP_HEALTH).filter((a) => a.sdk).length;

const n = (reason: string) => healStats.causes.find((c) => c.reason === reason)?.tools ?? 0;
const CATALOG = n('regex the SDK refuses') + n('regex the AI can’t read');
const ADAPTER_ITEMS = [
  { what: 'Merge “either these or those” inputs into one object, rule kept in the description', tools: n('inputs are anyOf/oneOf at the top') },
  { what: 'Send names with dots under a safe name, map calls back', tools: n('name not allowed') },
  { what: 'Clamp numbers larger than JSON can hold exactly', tools: n('number too large') },
  { what: 'Drop a nested $schema the AI refuses', tools: n('nested $schema') },
  { what: 'Inline schemas that refer to themselves', tools: n('schema refers to itself') },
  { what: 'Repair a broken $ref', tools: n('broken $ref') },
];
const ADAPTER = ADAPTER_ITEMS.reduce((s, x) => s + x.tools, 0);
const NONE = healStats.before - CATALOG - ADAPTER;

const ORIGINAL = '^(?!\\.{1,2}$)[^/]+$';
const REWRITE = '^(?:[^/.][^/]*|\\.[^/.][^/]*|\\.\\.[^/]+)$';
const TRIES = ['report.pdf', '.', '..', '...', '.env', 'a/b', '..x'];

type Place = 'catalog' | 'sdk' | 'adapter';

export default function Upstream() {
  const [on, setOn] = useState<Place | null>(null);
  const seg = (p: Place, count: number, cls: string, label: string) => (
    <button
      onMouseEnter={() => setOn(p)}
      onMouseLeave={() => setOn(null)}
      onFocus={() => setOn(p)}
      onBlur={() => setOn(null)}
      style={{ flexGrow: count }}
      className={`h-full min-w-[3px] text-left px-3 text-[12px] font-medium text-white truncate transition-opacity ${cls} ${on && on !== p ? 'opacity-35' : ''}`}
      aria-label={`${label}: ${fmt(count)} tools`}
    >
      {count > 300 ? `${label} · ${fmt(count)}` : ''}
    </button>
  );

  return (
    <div>
      <p className="text-[13px] text-muted mb-2">All {fmt(healStats.before)} broken tools, by where the lasting fix belongs</p>
      <div className="flex h-9 rounded-[var(--radius)] overflow-hidden gap-px bg-line">
        {seg('catalog', CATALOG, 'bg-[#c4614f]', 'Catalog')}
        {seg('adapter', ADAPTER, 'bg-[#7d70c9]', 'Provider adapters')}
        <span style={{ flexGrow: NONE }} className="h-full min-w-[3px] bg-line-strong" title={`${NONE} too big or invalid: no code change fixes them`} />
      </div>
      <p className="mt-2 text-[12.5px] text-faint">{NONE} more are too big for any model or plainly invalid. No code change fixes those.</p>

      <div className="mt-10 grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Place active={on === 'catalog'} dim={!!on && on !== 'catalog'} where="In the catalog" count={`${fmt(CATALOG)} tools`} color="text-[#c4614f]">
          <p>
            These regexes use a lookahead, which the SDK refuses to run in case it hangs. Six rewrites cover most of them. One pattern alone guards 1,185 ID fields.
          </p>
          <RegexTester />
        </Place>

        <Place active={on === 'sdk'} dim={!!on && on !== 'sdk'} where="In the SDK" count={`${WHOLE} apps`} color="text-ink" onHover={setOn} id="sdk">
          <p>
            When one tool’s regex won’t compile, the SDK throws, and every tool in that app fails to load. {WHOLE} apps go dark over a handful of tools.
          </p>
          <p className="mt-3">Skip the bad tool with a warning instead, and the rest of the app loads.</p>
          <div className="mt-4 space-y-2 text-[12.5px]">
            <p className="rounded-[var(--radius)] border border-bad-line bg-bad-tint/60 px-3 py-2">
              <span className="text-bad font-medium">Now:</span> <span className="font-mono">tools.get(&#123; toolkits: [&apos;exa&apos;] &#125;)</span> throws. 0 of 65 tools.
            </p>
            <p className="rounded-[var(--radius)] border border-good-line bg-good-tint/60 px-3 py-2">
              <span className="text-good font-medium">Skip and warn:</span> 50 of 65 tools load, 15 are named in a warning.
            </p>
          </div>
        </Place>

        <Place active={on === 'adapter'} dim={!!on && on !== 'adapter'} where="In the provider adapters" count={`${fmt(ADAPTER)} tools`} color="text-[#7d70c9]">
          <p>Each AI has its own rules for tool schemas. The adapters send tools as they are. A small reshape before sending fixes these:</p>
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {ADAPTER_ITEMS.map((x) => (
              <li key={x.what} className="flex justify-between gap-4 py-2 text-[12.5px]">
                <span>{x.what}</span>
                <span className="num text-muted shrink-0">{fmt(x.tools)}</span>
              </li>
            ))}
          </ul>
        </Place>
      </div>
    </div>
  );
}

function Place({ where, count, color, active, dim, children, onHover, id }: { where: string; count: string; color: string; active: boolean; dim: boolean; children: React.ReactNode; onHover?: (p: Place | null) => void; id?: Place }) {
  return (
    <div
      onMouseEnter={() => onHover && id && onHover(id)}
      onMouseLeave={() => onHover && onHover(null)}
      className={`rounded-[14px] border bg-paper p-5 text-[13.5px] text-body leading-relaxed transition-all duration-300 ${active ? 'border-ink shadow-[0_16px_40px_-24px_rgba(0,0,0,0.35)]' : 'border-line'} ${dim ? 'opacity-50' : ''}`}
    >
      <p className="label">{where}</p>
      <p className={`mt-2 text-[30px] font-light leading-none tracking-[-0.03em] num ${color}`}>{count}</p>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function RegexTester() {
  const [s, setS] = useState('..');
  const a = new RegExp(ORIGINAL).test(s);
  const b = new RegExp(REWRITE).test(s);
  return (
    <div className="mt-4 rounded-[10px] border border-line bg-bg-subtle p-3">
      <div className="font-mono text-[11px] leading-relaxed break-all space-y-1">
        <p><span className="text-faint">was </span><span className="text-bad">{ORIGINAL}</span></p>
        <p><span className="text-faint">now </span><span className="text-good">{REWRITE}</span></p>
      </div>
      <label className="mt-3 block text-[12px] text-muted">
        Try an ID
        <input
          value={s}
          onChange={(e) => setS(e.target.value)}
          spellCheck={false}
          className="mt-1 w-full font-mono text-[13px] px-2.5 py-1.5 rounded-[var(--radius)] border border-line bg-paper focus:outline-none focus:border-ink"
        />
      </label>
      <div className="mt-2 flex flex-wrap gap-1">
        {TRIES.map((t) => (
          <button key={t} onClick={() => setS(t)} className={`font-mono text-[11px] px-1.5 py-0.5 rounded-[2px] border ${s === t ? 'border-ink text-ink' : 'border-line text-muted hover:text-ink'}`}>
            {t}
          </button>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-[12px]">
        <Verdict label="Was" ok={a} />
        <Verdict label="Now" ok={b} />
      </div>
      <p className={`mt-2 text-[12px] ${a === b ? 'text-good' : 'text-bad'}`}>{a === b ? 'Same answer. The test suite checks every string of “.”, “/”, “a” and space up to 8 characters.' : 'Different answer'}</p>
    </div>
  );
}

function Verdict({ label, ok }: { label: string; ok: boolean }) {
  return (
    <p className="flex items-center gap-1.5 rounded-[var(--radius)] bg-paper border border-line px-2 py-1">
      <span className="text-muted">{label}</span>
      <span className={`ml-auto flex items-center gap-1 ${ok ? 'text-good' : 'text-bad'}`}>{ok ? <Check size={12} /> : <X size={12} />}{ok ? 'accepts' : 'rejects'}</span>
    </p>
  );
}
