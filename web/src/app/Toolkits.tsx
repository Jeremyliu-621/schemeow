'use client';

import { useMemo, useState } from 'react';
import { PROVIDERS, fmt, results, type CauseId } from '@/lib/results';

const causeTitle = Object.fromEntries(results.causes.map((c) => [c.id, c.title])) as Record<CauseId, string>;
const checked = PROVIDERS.filter((p) => results.providers[p.id]);

export default function Toolkits() {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return Object.entries(results.toolkits)
      .map(([slug, t]) => ({ slug, ...t, worst: Math.max(0, ...Object.values(t.failing)) }))
      .filter((t) => !needle || t.slug.includes(needle))
      .sort((a, b) => b.worst - a.worst || a.slug.localeCompare(b.slug));
  }, [q]);

  const toolsOf = (slug: string) => {
    const m = new Map<string, { provider: string; cause: CauseId }[]>();
    for (const [tool, tk, provider, cause] of results.tools) if (tk === slug) {
      const list = m.get(tool) ?? [];
      list.push({ provider, cause });
      m.set(tool, list);
    }
    return [...m.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  };

  return (
    <div>
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-6 px-6 sm:px-10 py-5 border-b border-line">
        <label htmlFor="tk-search" className="text-[14px] text-body">
          Find a toolkit
        </label>
        <input
          id="tk-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="exa, procore_core, hubspot…"
          className="w-full sm:w-80 px-3 py-2 text-[14px] bg-white border border-line-strong rounded-[var(--radius)] placeholder:text-faint focus:outline-none focus:border-ink"
        />
        <p className="text-[13px] text-muted sm:ml-auto num">
          {q && rows.length === 0
            ? `No failing toolkit matches “${q}”. Every tool in it passed, or the slug is spelled differently.`
            : `${fmt(rows.length)} toolkits with at least one failing tool`}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[14px]">
          <thead>
            <tr className="text-left text-muted border-b border-line">
              <th className="font-normal px-6 sm:px-10 py-3">Toolkit</th>
              <th className="font-normal px-4 py-3 text-right">Tools</th>
              {checked.map((p) => (
                <th key={p.id} className="font-normal px-4 py-3 text-right">
                  Failing on {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 200).map((t) => {
              const isOpen = open === t.slug;
              return (
                <ToolkitRow key={t.slug} slug={t.slug} tools={t.tools} failing={t.failing} isOpen={isOpen} onToggle={() => setOpen(isOpen ? null : t.slug)}>
                  {isOpen && (
                    <tr className="border-b border-line bg-bg-subtle">
                      <td colSpan={2 + checked.length} className="px-6 sm:px-10 py-4">
                        <ul className="font-mono text-[12.5px] leading-6 max-h-80 overflow-y-auto">
                          {toolsOf(t.slug).map(([tool, fails]) => (
                            <li key={tool} className="flex flex-wrap gap-x-4">
                              <span className="text-ink">{tool}</span>
                              <span className="text-muted font-sans">
                                {fails.map((f) => `${PROVIDERS.find((p) => p.id === f.provider)?.name}: ${causeTitle[f.cause].toLowerCase()}`).join('; ')}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    </tr>
                  )}
                </ToolkitRow>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ToolkitRow({
  slug,
  tools,
  failing,
  isOpen,
  onToggle,
  children,
}: {
  slug: string;
  tools: number;
  failing: Partial<Record<string, number>>;
  isOpen: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <>
      <tr className="border-b border-line hover:bg-bg-subtle">
        <td className="px-6 sm:px-10 py-2.5">
          <button onClick={onToggle} aria-expanded={isOpen} className="font-mono text-[13px] text-left hover:underline">
            {slug}
          </button>
        </td>
        <td className="px-4 py-2.5 text-right text-muted num">{fmt(tools)}</td>
        {checked.map((p) => {
          const n = failing[p.id] ?? 0;
          return (
            <td key={p.id} className="px-4 py-2.5 text-right num">
              {n ? (
                <span className="inline-flex items-center gap-2 justify-end">
                  <span className="hidden sm:inline-block h-1.5 bg-[#e87a6f] rounded-full" style={{ width: `${Math.max(3, (n / tools) * 64)}px` }} />
                  {fmt(n)}
                </span>
              ) : (
                <span className="text-faint">0</span>
              )}
            </td>
          );
        })}
      </tr>
      {children}
    </>
  );
}
