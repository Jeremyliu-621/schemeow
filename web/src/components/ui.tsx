// Dashboard primitives, after straw's components/dashboard/{section,kpi-tile}.tsx.

import type { ReactNode } from 'react';
import { BUCKETS, fmt, type Bucket } from '@/lib/results';

export function Section({ label, count, trailing, children, className = '' }: { label: string; count?: number; trailing?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[11px] font-medium tracking-[0.06em] uppercase text-muted" style={{ lineHeight: 1.4, letterSpacing: '0.06em' }}>
          {label}
          {typeof count === 'number' && <span className="ml-2 text-faint num">({fmt(count)})</span>}
        </h2>
        {trailing}
      </div>
      {children}
    </section>
  );
}

export function RowGroup({ children }: { children: ReactNode }) {
  return <div className="border border-line rounded-[var(--radius)] overflow-hidden bg-card">{children}</div>;
}

export function Row({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`px-4 py-3 border-b border-line last:border-b-0 ${className}`}>{children}</div>;
}

export function KpiTile({ label, value, unit, note, tone }: { label: string; value: string; unit?: string; note?: string; tone?: string }) {
  return (
    <div className="p-5 rounded-[var(--radius)] border border-line bg-bg h-full">
      <p className="text-[11px] font-medium uppercase text-muted mb-2" style={{ letterSpacing: '0.06em' }}>
        {label}
      </p>
      <div className="flex items-baseline gap-1">
        <p className="text-[28px] font-semibold num" style={{ letterSpacing: '-0.02em', lineHeight: 1.1, color: tone }}>
          {value}
        </p>
        {unit && <span className="text-[14px] font-medium text-muted">{unit}</span>}
      </div>
      {note && <p className="mt-2 text-[13px] text-muted leading-snug">{note}</p>}
    </div>
  );
}

export function StackedBar({ buckets, max, height = 8 }: { buckets: Record<Bucket, number>; max: number; height?: number }) {
  return (
    <div className="flex rounded-full overflow-hidden bg-bg-strong w-full" style={{ height }}>
      {BUCKETS.map((b) =>
        buckets[b.id] ? <div key={b.id} title={`${b.short}: ${fmt(buckets[b.id])}`} style={{ width: `${(buckets[b.id] / max) * 100}%`, background: b.color }} /> : null,
      )}
    </div>
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-muted">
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
  if (broken === undefined) return <span className="text-[12px] text-faint">checking</span>;
  if (broken === 0)
    return (
      <span className="inline-flex items-center gap-1.5 text-[12px] text-[#3f7d4e]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#16a34a]" />
        Works
      </span>
    );
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-[#b4483d] num">
      <span className="w-1.5 h-1.5 rounded-full bg-[var(--coral)]" />
      {fmt(broken)}
      {total ? ` of ${fmt(total)}` : ''} broken
    </span>
  );
}

export function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`px-3 py-1 text-[13px] rounded-[var(--radius)] border transition-colors ${active ? 'bg-ink text-white border-ink' : 'bg-card border-line-strong text-body hover:border-ink'}`}
    >
      {children}
    </button>
  );
}

export function SearchInput({ value, onChange, placeholder, label }: { value: string; onChange: (v: string) => void; placeholder: string; label: string }) {
  return (
    <input
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full sm:w-72 px-3 py-1.5 text-[14px] bg-card border border-line-strong rounded-[var(--radius)] placeholder:text-faint focus:outline-none focus:border-ink"
    />
  );
}
