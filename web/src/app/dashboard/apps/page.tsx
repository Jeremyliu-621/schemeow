'use client';

import { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';
import { PROVIDERS, bucketColor, fmt, results } from '@/lib/results';
import { Chip, Row, RowGroup, SearchInput, Section, Status } from '@/components/ui';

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
    <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-8 items-start">
      <Section
        label="Apps"
        count={rows.length}
        trailing={
          <div className="flex items-center gap-2">
            <Chip active={onlyBroken} onClick={() => setOnlyBroken(true)}>
              Broken
            </Chip>
            <Chip active={!onlyBroken} onClick={() => setOnlyBroken(false)}>
              All
            </Chip>
          </div>
        }
      >
        <div className="mb-3">
          <SearchInput label="Search apps" value={q} onChange={setQ} placeholder="Search apps, like gmail or procore" />
        </div>
        <RowGroup>
          <Row className="hidden md:grid grid-cols-[1fr_70px_repeat(3,130px)] gap-4 text-[12px] text-muted bg-bg-subtle">
            <span>App</span>
            <span className="text-right">Tools</span>
            {PROVIDERS.map((p) => (
              <span key={p.id}>{p.name}</span>
            ))}
          </Row>
          {rows.length === 0 && <Row className="text-[14px] text-muted">No app matches “{q}”.</Row>}
          {rows.slice(0, 150).map(([slug, t]) => (
            <button
              key={slug}
              onClick={() => setSelected(slug)}
              className={`w-full text-left grid grid-cols-[1fr_auto] md:grid-cols-[1fr_70px_repeat(3,130px)] gap-x-4 gap-y-1 items-center px-4 py-2.5 border-b border-line last:border-b-0 hover:bg-bg-subtle ${selected === slug ? 'bg-bg-subtle' : ''}`}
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
          {rows.length > 150 && <Row className="text-[13px] text-muted">Showing 150 of {fmt(rows.length)}. Search to narrow it down.</Row>}
        </RowGroup>
      </Section>

      <div className="xl:sticky xl:top-[84px]">{selected ? <AppPanel slug={selected} onClose={() => setSelected(null)} /> : <EmptyPanel />}</div>
    </div>
  );
}

function EmptyPanel() {
  return (
    <div className="border border-line rounded-[var(--radius)] p-8 text-center">
      <p className="text-[15px] font-medium">Pick an app</p>
      <p className="text-[14px] text-muted mt-1">Its broken tools, and why each one breaks, show up here.</p>
    </div>
  );
}

function AppPanel({ slug, onClose }: { slug: string; onClose: () => void }) {
  const t = results.toolkits[slug];
  const tools = useMemo(() => {
    const m = new Map<string, { provider: string; bucket: string; reason: string }[]>();
    for (const [tool, tk, provider, bucket, reason] of results.tools) if (tk === slug) m.set(tool, [...(m.get(tool) ?? []), { provider, bucket, reason }]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [slug]);
  if (!t) return <EmptyPanel />;
  const anySdk = tools.some(([, f]) => f.some((x) => x.bucket === 'sdk'));

  return (
    <div className="border border-line rounded-[var(--radius)] bg-card">
      <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-line">
        <div>
          <p className="font-mono text-[14px]">{slug}</p>
          <p className="text-[13px] text-muted">{fmt(t.tools)} tools</p>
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
        <p className="px-5 py-3 text-[13px] text-[#8a3a31] bg-[#fcebe9] border-b border-line">
          Loading this app by name fails outright: one tool crashes Composio&apos;s SDK, which takes every other tool in the app down with it.
        </p>
      )}
      {tools.length === 0 ? (
        <p className="px-5 py-6 text-[14px] text-muted">Every tool in this app works on the AIs checked so far.</p>
      ) : (
        <ul className="max-h-[55vh] overflow-y-auto">
          {tools.map(([tool, fails]) => (
            <li key={tool} className="px-5 py-2.5 border-b border-line last:border-b-0">
              <p className="font-mono text-[12.5px] break-all">{tool}</p>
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
