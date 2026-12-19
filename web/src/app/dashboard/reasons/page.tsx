import Link from 'next/link';
import { BUCKETS, PROVIDERS, REASONS, fmt, results } from '@/lib/results';
import { Lead } from '@/components/ui';

export default function ReasonsPage() {
  return (
    <div className="space-y-6">
      <Lead>Every broken tool fails in one of three ways. Here is each one, a real tool it happens to, the error a developer sees, and who can fix it.</Lead>
      {REASONS.map((r) => {
        const b = BUCKETS.find((x) => x.id === r.bucket)!;
        return (
          <section key={r.bucket} className="border border-line rounded-[var(--radius)] bg-paper grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="p-5 sm:p-6 lg:border-r border-line border-b lg:border-b-0">
              <div className="flex items-center gap-2.5">
                <span className="w-3 h-3 rounded-[2px]" style={{ background: b.color }} />
                <h2 className="text-[20px]">{r.title}</h2>
              </div>
              <p className="mt-2 text-[14.5px] text-body leading-relaxed max-w-[68ch]">{r.body}</p>
              <div className="mt-4 rounded-[var(--radius)] border border-bad-line bg-bad-tint/60 overflow-hidden">
                <p className="px-3 py-1.5 text-[12px] text-muted border-b border-bad-line font-mono">{r.example}</p>
                <p className="px-3 py-2 font-mono text-[12.5px] text-bad break-words">{r.error}</p>
              </div>
              <p className="mt-4 text-[14px] text-body max-w-[68ch]">
                <span className="font-medium text-ink">Who can fix it: </span>
                {r.fix}
              </p>
            </div>
            <div className="p-5 sm:p-6">
              <p className="text-[13px] text-muted mb-2">Tools affected</p>
              <ul>
                {PROVIDERS.map((p) => {
                  const pr = results.providers[p.id];
                  return (
                    <li key={p.id} className="flex items-baseline justify-between py-2 border-b border-line last:border-b-0">
                      <span className="text-[14px]">{p.name}</span>
                      {pr ? <span className="text-[20px] font-semibold num">{fmt(pr.buckets[r.bucket])}</span> : <span className="text-[13px] text-warn">Partial</span>}
                    </li>
                  );
                })}
              </ul>
              <Link href="/dashboard/tools" className="inline-block mt-3 text-[13px] text-muted hover:text-ink underline underline-offset-2">
                See the tools
              </Link>
            </div>
          </section>
        );
      })}
    </div>
  );
}
