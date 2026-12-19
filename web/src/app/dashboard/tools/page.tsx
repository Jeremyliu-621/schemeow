'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BROKEN, BUCKETS, PROVIDERS, checkedProviders, fmt, type Bucket, type ProviderId } from '@/lib/results';
import { Chip, Pill, SearchInput } from '@/components/ui';

export default function ToolsPage() {
  const [q, setQ] = useState('');
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [provider, setProvider] = useState<ProviderId | null>(null);
  const [onlyUnfixed, setOnlyUnfixed] = useState(false);
  const needle = q.trim().toUpperCase();

  const rows = useMemo(
    () =>
      BROKEN.filter(
        (t) =>
          (!onlyUnfixed || !t.fixed) &&
          (!needle || t.slug.includes(needle) || t.toolkit.toUpperCase().includes(needle)) &&
          t.fails.some((f) => (!bucket || f.bucket === bucket) && (!provider || f.provider === provider)),
      ),
    [needle, bucket, provider, onlyUnfixed],
  );

  return (
    <section className="border border-line rounded-[var(--radius)] bg-paper">
      <div className="px-4 sm:px-5 py-3 border-b border-line space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SearchInput label="Search tools" value={q} onChange={setQ} placeholder="Search by tool or app" />
          <span className="text-[13px] text-muted num">{fmt(rows.length)} tools</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Chip active={!provider} onClick={() => setProvider(null)}>
            Any AI
          </Chip>
          {checkedProviders.map((p) => (
            <Chip key={p.id} active={provider === p.id} onClick={() => setProvider(provider === p.id ? null : p.id)}>
              {p.name}
            </Chip>
          ))}
          <span className="w-px h-5 bg-line mx-1" />
          <Chip active={!bucket} onClick={() => setBucket(null)}>
            Any reason
          </Chip>
          {BUCKETS.map((b) => (
            <Chip key={b.id} active={bucket === b.id} onClick={() => setBucket(bucket === b.id ? null : b.id)}>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-[2px]" style={{ background: b.color }} />
                {b.short}
              </span>
            </Chip>
          ))}
          <span className="w-px h-5 bg-line mx-1" />
          <Chip active={onlyUnfixed} onClick={() => setOnlyUnfixed(!onlyUnfixed)}>
            Only ones with no fix
          </Chip>
        </div>
      </div>
      <div className="hidden md:grid grid-cols-[minmax(0,1.2fr)_170px_minmax(0,1fr)_84px] gap-4 px-5 py-2 text-[12px] text-muted bg-bg-subtle border-b border-line">
        <span>Tool</span>
        <span>App</span>
        <span>What goes wrong</span>
        <span>Fix</span>
      </div>
      {rows.length === 0 && <p className="px-5 py-6 text-[14px] text-muted">No broken tool matches these filters. Clear one to see more.</p>}
      {rows.slice(0, 200).map((t) => {
        const shown = t.fails.filter((f) => (!bucket || f.bucket === bucket) && (!provider || f.provider === provider));
        const groups = [...new Set(shown.map((f) => f.bucket + '|' + f.reason))];
        return (
          <div key={t.slug} className="grid grid-cols-1 md:grid-cols-[minmax(0,1.2fr)_170px_minmax(0,1fr)_84px] gap-x-4 gap-y-1 items-start px-5 py-2.5 border-b border-line last:border-b-0">
            <span className="font-mono text-[12.5px] break-all">{t.slug}</span>
            <Link href={`/dashboard/apps?app=${t.toolkit}`} className="font-mono text-[12.5px] text-muted hover:text-ink truncate">
              {t.toolkit}
            </Link>
            <span className="space-y-0.5">
              {groups.map((g) => {
                const [b, reason] = g.split('|');
                const who = shown.filter((f) => f.bucket + '|' + f.reason === g).map((f) => PROVIDERS.find((p) => p.id === f.provider)!.name);
                return (
                  <span key={g} className="flex items-center gap-1.5 text-[13px]">
                    <span className="w-2 h-2 rounded-[2px] shrink-0" style={{ background: BUCKETS.find((x) => x.id === b)!.color }} />
                    <span>{reason}</span>
                    <span className="text-muted">({who.length === checkedProviders.length && who.length > 1 ? 'both' : who.join(', ')})</span>
                  </span>
                );
              })}
            </span>
            <span>{t.fixed ? <Pill tone="good">Fixed</Pill> : <Pill tone="bad">No fix</Pill>}</span>
          </div>
        );
      })}
      {rows.length > 200 && <p className="px-5 py-3 text-[13px] text-muted">Showing 200 of {fmt(rows.length)}. Filter or search to narrow it down.</p>}
    </section>
  );
}
