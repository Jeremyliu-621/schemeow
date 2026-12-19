// Dashboard primitives. Panels hold content; a Flow strip shows a sequence of numbers where
// each step is a subset of the one before (checked -> broken -> fixed).

import type { ReactNode } from 'react';
import { BUCKETS, fmt, type Bucket } from '@/lib/results';

export function Panel({ title, note, aside, children, className = '', flush = false }: { title: string; note?: ReactNode; aside?: ReactNode; children: ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={`border border-line rounded-[var(--radius)] bg-paper ${className}`}>
      <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-4 sm:px-5 pt-4 pb-3">
        <div>
          <h2 className="label">{title}</h2>
          {note && <p className="text-[13px] text-muted mt-0.5">{note}</p>}
        </div>
        {aside}
      </header>
      <div className={flush ? 'border-t border-line' : 'px-4 sm:px-5 pb-4'}>{children}</div>
    </section>
  );
}

/** Lead sentence at the top of a page: one line saying what the page answers. */
export function Lead({ children }: { children: ReactNode }) {
  return <p className="text-[15px] text-body leading-relaxed max-w-[68ch]">{children}</p>;
}

export function RowGroup({ children }: { children: ReactNode }) {
  return <div className="border border-line rounded-[var(--radius)] overflow-hidden bg-paper">{children}</div>;
}

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`px-4 py-2.5 border-b border-line last:border-b-0 ${className}`}>{children}</div>;
}

type Step = { value: string; label: string; tone?: 'bad' | 'good' | 'ink'; sub?: string };

/** A left-to-right sequence of figures: each one is part of the one before it. */
export function Flow({ steps }: { steps: Step[] }) {
  const tone = { bad: 'text-bad', good: 'text-good', ink: 'text-ink' };
  return (
    <ol className="grid grid-cols-2 lg:flex border border-line rounded-[var(--radius)] bg-paper overflow-hidden">
      {steps.map((s, i) => (
        <li key={s.label} className={`relative flex-1 px-5 py-4 border-line ${i % 2 === 0 ? 'border-r' : ''} ${i < steps.length - 2 ? 'border-b lg:border-b-0' : ''} lg:border-b-0 ${i < steps.length - 1 ? 'lg:border-r' : 'lg:border-r-0'}`}>
          <p className={`text-[28px] font-semibold num leading-none tracking-[-0.02em] ${tone[s.tone ?? 'ink']}`}>{s.value}</p>
          <p className="mt-2 text-[13px] text-body leading-snug">{s.label}</p>
          {s.sub && <p className="text-[12px] text-muted leading-snug">{s.sub}</p>}
          {i < steps.length - 1 && (
            <span aria-hidden className="hidden lg:flex absolute -right-[9px] top-1/2 -translate-y-1/2 z-10 w-[17px] h-[17px] rotate-45 border-t border-r border-line bg-paper" />
          )}
        </li>
      ))}
    </ol>
  );
}

export function StackedBar({ buckets, max, height = 8 }: { buckets: Record<Bucket, number>; max: number; height?: number }) {
  return (
    <div className="flex rounded-[2px] overflow-hidden bg-panel w-full" style={{ height }}>
      {BUCKETS.map((b) =>
        buckets[b.id] ? <div key={b.id} title={`${b.short}: ${fmt(buckets[b.id])}`} style={{ width: `${(buckets[b.id] / max) * 100}%`, background: b.color }} /> : null,
      )}
    </div>
  );
}

export function Meter({ value, max, color = 'var(--good)', height = 6 }: { value: number; max: number; color?: string; height?: number }) {
  return (
    <span className="block rounded-[2px] bg-panel overflow-hidden w-full" style={{ height }}>
      <span className="block h-full" style={{ width: `${max ? (value / max) * 100 : 0}%`, background: color }} />
    </span>
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-muted">
      {BUCKETS.map((b) => (
        <span key={b.id} className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-[2px]" style={{ background: b.color }} />
          {b.short}
        </span>
      ))}
    </div>
  );
}

export function Status({ broken, total }: { broken: number | undefined; total?: number }) {
  if (broken === undefined) return <span className="text-[12px] text-faint">not checked</span>;
  if (broken === 0) return <span className="text-[12.5px] text-good">Works</span>;
  return (
    <span className="text-[12.5px] text-bad num">
      {fmt(broken)}
      {total ? <span className="text-muted"> of {fmt(total)}</span> : ''} broken
    </span>
  );
}

export function Pill({ tone, children, title }: { tone: 'bad' | 'good' | 'warn' | 'plain'; children: ReactNode; title?: string }) {
  const c = {
    bad: 'bg-bad-tint text-bad border-bad-line',
    good: 'bg-good-tint text-good border-good-line',
    warn: 'bg-warn-tint text-warn border-[#ecd3a6]',
    plain: 'bg-panel text-muted border-line',
  }[tone];
  return (
    <span title={title} className={`inline-flex items-center whitespace-nowrap text-[11.5px] font-medium px-1.5 py-[1px] rounded-[var(--radius)] border ${c}`}>
      {children}
    </span>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`px-2.5 py-1 text-[13px] rounded-[var(--radius)] border transition-colors ${active ? 'bg-ink text-white border-ink' : 'bg-paper border-line-strong text-body hover:border-ink'}`}
    >
      {children}
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <input
      type="search"
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full sm:w-80 px-3 py-1.5 text-[14px] bg-paper border border-line-strong rounded-[var(--radius)] placeholder:text-faint focus:outline-none focus:border-ink"
    />
  );
}

export function Code({ children }: { children: string }) {
  return <pre className="rounded-[var(--radius)] border border-line bg-panel px-4 py-3 text-[12.5px] leading-relaxed font-mono overflow-x-auto text-ink">{children}</pre>;
}
