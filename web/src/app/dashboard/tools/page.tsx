'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BUCKETS, PROVIDERS, checkedProviders, fmt, results, type Bucket, type ProviderId } from '@/lib/results';
import { Chip, Row, RowGroup, SearchInput, Section } from '@/components/ui';

type Tool = { slug: string; toolkit: string; fails: { provider: ProviderId; bucket: Bucket; reason: string }[] };

const ALL: Tool[] = (() => {
  const m = new Map<string, Tool>();
  for (const [slug, toolkit, provider, bucket, reason] of results.tools) {
    const t = m.get(slug) ?? { slug, toolkit, fails: [] };
    t.fails.push({ provider, bucket, reason });
    m.set(slug, t);
  }
  return [...m.values()].sort((a, b) => a.slug.localeCompare(b.slug));
})();

export default function ToolsPage() {
  const [q, setQ] = useState('');
  const [bucket, setBucket] = useState<Bucket | null>(null);
  const [provider, setProvider] = useState<ProviderId | null>(null);
  const needle = q.trim().toUpperCase();

  const rows = useMemo(
    () =>
      ALL.filter(
        (t) =>
          (!needle || t.slug.includes(needle) || t.toolkit.toUpperCase().includes(needle)) &&
          t.fails.some((f) => (!bucket || f.bucket === bucket) && (!provider || f.provider === provider)),
      ),
    [needle, bucket, provider],
  );

  return (
    <Section label="Broken tools" count={rows.length}>
      <div className="flex flex-col gap-3 mb-3">
        <SearchInput label="Search tools" value={q} onChange={setQ} placeholder="Search by tool or app" />
        <div className="flex flex-wrap gap-2">
          <Chip active={!provider} onClick={() => setProvider(null)}>
            Any AI
          </Chip>
          {checkedProviders.map((p) => (
            <Chip key={p.id} active={provider === p.id} onClick={() => setProvider(p.id)}>
              {p.name}
            </Chip>
          ))}
          <span className="w-px bg-line mx-1" />
          <Chip active={!bucket} onClick={() => setBucket(null)}>
            Any reason
          </Chip>
          {BUCKETS.map((b) => (
            <Chip key={b.id} active={bucket === b.id} onClick={() => setBucket(b.id)}>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-[2px]" style={{ background: b.color }} />
                {b.short}
              </span>
            </Chip>
          ))}
        </div>
      </div>
      <RowGroup>
        <Row className="hidden md:grid grid-cols-[1fr_200px_1fr] gap-4 text-[12px] text-muted bg-bg-subtle">
          <span>Tool</span>
          <span>App</span>
          <span>What goes wrong</span>
        </Row>
        {rows.length === 0 && <Row className="text-[14px] text-muted">No broken tool matches these filters.</Row>}
        {rows.slice(0, 200).map((t) => {
          const shown = t.fails.filter((f) => (!bucket || f.bucket === bucket) && (!provider || f.provider === provider));
          const groups = [...new Set(shown.map((f) => f.bucket + '|' + f.reason))];
          return (
            <Row key={t.slug} className="grid grid-cols-1 md:grid-cols-[1fr_200px_1fr] gap-x-4 gap-y-1 items-start">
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
                      <span className="text-muted">· {who.length === checkedProviders.length && who.length > 1 ? 'every AI' : who.join(', ')}</span>
                    </span>
                  );
                })}
              </span>
            </Row>
          );
        })}
        {rows.length > 200 && <Row className="text-[13px] text-muted">Showing 200 of {fmt(rows.length)}. Filter or search to narrow it down.</Row>}
      </RowGroup>
    </Section>
  );
}
