'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import { APP_HEALTH, BROKEN, PROVIDERS, bucketColor, fmt, results } from '@/lib/results';
import { Chip, Pill, SearchInput, Status } from '@/components/ui';

const worst = (t: (typeof results.toolkits)[string]) => Math.max(0, ...Object.values(t.failing));

export default function AppsPage() {
  return (
    <Suspense>
      <Apps />
    </Suspense>
  );
}

function Apps() {
  const initial = useSearchParams().get('app');
  const [q, setQ] = useState(initial ?? '');
  const [onlyBroken, setOnlyBroken] = useState(!initial);
  const [selected, setSelected] = useState<string | null>(initial);
  const needle = q.trim().toLowerCase();

  const rows = useMemo(
    () =>
      Object.entries(results.toolkits)
        .filter(([slug, t]) => (!onlyBroken || worst(t) > 0) && (!needle || slug.includes(needle)))
        .sort((a, b) => Number(b[0] === needle) - Number(a[0] === needle) || worst(b[1]) - worst(a[1]) || a[0].localeCompare(b[0])),
    [needle, onlyBroken],
  );

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_400px] gap-6 items-start">
      <section className="border border-line rounded-[var(--radius)] bg-paper">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-line">
          <SearchInput label="Search apps" value={q} onChange={setQ} placeholder="Search apps, like gmail or exa" />
          <div className="flex items-center gap-2">
            <span className="text-[13px] text-muted num mr-1">{fmt(rows.length)} apps</span>
            <Chip active={onlyBroken} onClick={() => setOnlyBroken(true)}>
              With broken tools
            </Chip>
            <Chip active={!onlyBroken} onClick={() => setOnlyBroken(false)}>
              All
            </Chip>
          </div>
        </div>
        <div className="hidden md:grid grid-cols-[minmax(0,1fr)_64px_repeat(3,118px)] gap-4 px-5 py-2 text-[12px] text-muted bg-bg-subtle border-b border-line">
          <span>App</span>
          <span className="text-right">Tools</span>
          {PROVIDERS.map((p) => (
            <span key={p.id}>{p.name}</span>
          ))}
        </div>
        {rows.length === 0 && <p className="px-5 py-6 text-[14px] text-muted">No app matches “{q}”. Try part of the name.</p>}
        {rows.slice(0, 150).map(([slug, t]) => (
          <button
            key={slug}
            onClick={() => setSelected(slug)}
            aria-pressed={selected === slug}
            className={`w-full text-left grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_64px_repeat(3,118px)] gap-x-4 gap-y-1 items-center px-5 py-2.5 border-b border-line last:border-b-0 ${selected === slug ? 'bg-bg-subtle' : 'hover:bg-bg-subtle'}`}
          >
            <span className="font-mono text-[13px] truncate">{slug}</span>
            <span className="text-[13px] text-muted text-right num">{fmt(t.tools)}</span>
            {PROVIDERS.map((p) => (
              <span key={p.id} className="hidden md:block">
                <Status broken={results.providers[p.id] ? (t.failing[p.id] ?? 0) : undefined} />
              </span>
            ))}
          </button>
        ))}
        {rows.length > 150 && <p className="px-5 py-3 text-[13px] text-muted">Showing 150 of {fmt(rows.length)}. Search to narrow it down.</p>}
      </section>

      <div className="xl:sticky xl:top-[60px]">{selected ? <AppPanel slug={selected} onClose={() => setSelected(null)} /> : <EmptyPanel />}</div>
    </div>
  );
}

function EmptyPanel() {
  return (
    <div className="border border-dashed border-line-strong rounded-[var(--radius)] p-8 text-center">
      <p className="text-[15px] font-medium">Pick an app</p>
      <p className="text-[14px] text-muted mt-1">Its broken tools, why each one breaks, and whether it can be fixed show up here.</p>
    </div>
  );
}

function AppPanel({ slug, onClose }: { slug: string; onClose: () => void }) {
  const t = results.toolkits[slug];
  const tools = useMemo(() => BROKEN.filter((b) => b.toolkit === slug), [slug]);
  if (!t) return <EmptyPanel />;
  const h = APP_HEALTH[slug];
  const anySdk = h?.sdk;

  return (
    <div className="border border-line rounded-[var(--radius)] bg-paper">
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line">
        <div>
          <p className="font-mono text-[14px]">{slug}</p>
          <p className="text-[13px] text-muted">
            {fmt(t.tools)} tools{h ? <>, {fmt(h.broken)} broken, <span className="text-good">{fmt(h.fixed)} fixable</span></> : null}
          </p>
        </div>
        <button onClick={onClose} aria-label="Close" className="text-muted hover:text-ink">
          <X size={16} />
        </button>
      </div>
      <div className="grid grid-cols-3 border-b border-line">
        {PROVIDERS.map((p, i) => (
          <div key={p.id} className={`px-4 py-3 ${i < 2 ? 'border-r border-line' : ''}`}>
            <p className="text-[12px] text-muted mb-1">{p.name}</p>
            <Status broken={results.providers[p.id] ? (t.failing[p.id] ?? 0) : undefined} />
          </div>
        ))}
      </div>
      {anySdk && (
        <p className="px-5 py-3 text-[13px] text-bad bg-bad-tint border-b border-line">
          Loading this app by name fails outright: one tool crashes Composio&apos;s SDK, which takes every other tool in the app down with it.
        </p>
      )}
      {tools.length === 0 ? (
        <p className="px-5 py-6 text-[14px] text-muted">Every tool in this app works on the AIs checked so far.</p>
      ) : (
        <ul className="max-h-[55vh] overflow-y-auto">
          {tools.map(({ slug: tool, fails, fixed }) => (
            <li key={tool} className="px-5 py-2.5 border-b border-line last:border-b-0">
              <div className="flex items-start justify-between gap-3">
                <p className="font-mono text-[12.5px] break-all">{tool}</p>
                {fixed ? <Pill tone="good">Fixable</Pill> : <Pill tone="bad">No fix</Pill>}
              </div>
              {[...new Map(fails.map((f) => [f.bucket + f.reason, f])).values()].map((f) => (
                <p key={f.bucket + f.reason} className="flex items-center gap-1.5 text-[12px] text-muted mt-0.5">
                  <span className="w-2 h-2 rounded-[2px]" style={{ background: bucketColor(f.bucket as never) }} />
                  {f.reason} ·{' '}
                  {fails
                    .filter((x) => x.bucket + x.reason === f.bucket + f.reason)
                    .map((x) => PROVIDERS.find((p) => p.id === x.provider)?.name)
                    .join(', ')}
                </p>
              ))}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
