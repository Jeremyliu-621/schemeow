'use client';

import { useMemo, useState } from 'react';
import { BUCKETS, checkedProviders, fmt, results } from '@/lib/results';

const POPULAR = ['gmail', 'github', 'slack', 'notion', 'exa', 'firecrawl', 'procore_core', 'sap_s4hana'];
const colorOf = Object.fromEntries(BUCKETS.map((b) => [b.id, b.color]));

export default function Toolkits() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const needle = q.trim().toLowerCase();

  const rows = useMemo(() => {
    return Object.entries(results.toolkits)
      .map(([slug, t]) => ({ slug, ...t, worst: Math.max(0, ...Object.values(t.failing)) }))
      .filter((t) => (needle ? t.slug.includes(needle) : t.worst > 0))
      .sort((a, b) => (needle ? Number(b.slug === needle) - Number(a.slug === needle) : 0) || b.worst - a.worst || a.slug.localeCompare(b.slug));
  }, [needle]);

  const toolsOf = (slug: string) => {
    const m = new Map<string, { provider: string; bucket: string; reason: string }[]>();
    for (const [tool, tk, provider, bucket, reason] of results.tools)
      if (tk === slug) m.set(tool, [...(m.get(tool) ?? []), { provider, bucket, reason }]);
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };

  return (
    <div>
      <div className="px-6 sm:px-10 py-6 border-b border-line flex flex-col gap-4">
        <input
          aria-label="App name"
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(null);
          }}
          placeholder="Type an app, like gmail or procore"
          className="w-full max-w-md px-4 py-3 text-[16px] bg-white border border-line-strong rounded-[var(--radius)] placeholder:text-faint focus:outline-none focus:border-ink"
        />
        <div className="flex flex-wrap gap-2">
          {POPULAR.filter((s) => results.toolkits[s]).map((s) => (
            <button
              key={s}
              onClick={() => {
                setQ(s);
                setOpen(s);
              }}
              className="px-3 py-1 text-[13px] font-mono rounded-[var(--radius)] border border-line-strong bg-white hover:border-ink"
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {needle && rows.length === 0 && (
        <p className="px-6 sm:px-10 py-8 text-[15px] text-body">No app called “{q}” in the catalog. Try a shorter part of the name.</p>
      )}
      {!needle && <p className="px-6 sm:px-10 pt-6 text-[14px] text-muted">{fmt(rows.length)} apps have at least one tool that breaks. Worst first; click one to see its tools. If any tool in an app crashes the SDK, loading that app by name fails for all of its tools.</p>}

      <ul className="px-6 sm:px-10 py-4">
        {rows.slice(0, needle ? 50 : 60).map((t) => {
          const isOpen = open === t.slug;
          const broken = checkedProviders.map((p) => ({ p, n: t.failing[p.id] ?? 0 }));
          return (
            <li key={t.slug} className="border-b border-line last:border-b-0">
              <button
                onClick={() => setOpen(isOpen ? null : t.slug)}
                aria-expanded={isOpen}
                disabled={t.worst === 0}
                className="w-full grid grid-cols-[1fr_auto] sm:grid-cols-[240px_1fr_auto] gap-x-6 gap-y-1 items-center py-3 text-left enabled:hover:bg-bg-subtle"
              >
                <span className="font-mono text-[13.5px] truncate">{t.slug}</span>
                <span className="hidden sm:block h-2 rounded-full bg-bg-strong overflow-hidden">
                  <span className="block h-full rounded-full bg-[#e87a6f]" style={{ width: `${(t.worst / t.tools) * 100}%` }} />
                </span>
                <span className="text-[14px] text-body num text-right">
                  {t.worst === 0 ? (
                    <span className="text-[#3f7d4e]">All {fmt(t.tools)} tools work</span>
                  ) : (
                    <>
                      <b className="font-medium text-ink">{fmt(t.worst)}</b> of {fmt(t.tools)} tools break
                    </>
                  )}
                </span>
              </button>
              {isOpen && t.worst > 0 && (
                <div className="pb-5">
                  <p className="text-[13px] text-muted mb-2">
                    {broken.map(({ p, n }) => `${p.name}: ${fmt(n)}`).join(' · ')}
                  </p>
                  <ul className="font-mono text-[12.5px] leading-6 max-h-80 overflow-y-auto border border-line rounded-[var(--radius)] bg-white p-3">
                    {toolsOf(t.slug).map(([tool, fails]) => {
                      const reasons = [...new Set(fails.map((f) => `${f.bucket}|${f.reason}`))];
                      const who = fails.length === checkedProviders.length ? 'every AI' : fails.map((f) => checkedProviders.find((p) => p.id === f.provider)?.name).join(', ');
                      return (
                        <li key={tool} className="flex flex-wrap items-center gap-x-3">
                          <span className="w-2 h-2 rounded-[2px] shrink-0" style={{ background: colorOf[reasons[0].split('|')[0]] }} />
                          <span>{tool}</span>
                          <span className="font-sans text-muted">
                            {reasons.map((r) => r.split('|')[1]).join('; ')} ({who})
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
