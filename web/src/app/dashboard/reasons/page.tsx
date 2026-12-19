import Link from 'next/link';
import { BUCKETS, PROVIDERS, REASONS, fmt, results } from '@/lib/results';
import { Section } from '@/components/ui';

export default function ReasonsPage() {
  return (
    <div className="space-y-10">
      {REASONS.map((r) => {
        const b = BUCKETS.find((x) => x.id === r.bucket)!;
        return (
          <Section key={r.bucket} label={b.short}>
            <div className="border border-line rounded-[var(--radius)] bg-card grid grid-cols-1 lg:grid-cols-[1fr_320px]">
              <div className="p-6 lg:border-r border-line border-b lg:border-b-0">
                <div className="flex items-center gap-3">
                  <span className="w-3 h-3 rounded-[2px]" style={{ background: b.color }} />
                  <h3 className="text-[20px]">{r.title}</h3>
                </div>
                <p className="mt-3 text-[15px] text-body leading-relaxed max-w-[70ch]">{r.body}</p>
                <div className="mt-5 rounded-[var(--radius)] border border-line p-4" style={{ background: b.tint }}>
                  <p className="text-[12px] text-muted">Example tool</p>
                  <p className="font-mono text-[13px] break-all">{r.example}</p>
                  <p className="text-[12px] text-muted mt-3">The error a developer gets</p>
                  <p className="font-mono text-[12.5px] break-words">{r.error}</p>
                </div>
                <p className="mt-5 text-[14px] text-body">
                  <span className="font-medium text-ink">Who can fix it: </span>
                  {r.fix}
                </p>
              </div>
              <div className="p-6">
                <p className="text-[12px] text-muted mb-3">Tools affected</p>
                <ul className="space-y-3">
                  {PROVIDERS.map((p) => {
                    const pr = results.providers[p.id];
                    return (
                      <li key={p.id} className="flex items-baseline justify-between border-b border-line pb-2 last:border-b-0">
                        <span className="text-[14px]">{p.name}</span>
                        {pr ? <span className="text-[22px] font-light num">{fmt(pr.buckets[r.bucket])}</span> : <span className="text-[13px] text-muted">checking</span>}
                      </li>
                    );
                  })}
                </ul>
                <Link href="/dashboard/tools" className="inline-block mt-4 text-[13px] text-muted hover:text-ink underline underline-offset-2">
                  See the tools
                </Link>
              </div>
            </div>
          </Section>
        );
      })}
    </div>
  );
}
