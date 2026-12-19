'use client';

// A slowly scrolling feed of real drift findings (confirmed by hand), filterable by kind.
// Pauses on hover so a finding can be read; reduced motion shows a static list.

import { useMemo, useState } from 'react';
import { drift } from '@/lib/drift';

type F = (typeof drift.findings)[number];
const REAL = drift.findings.filter((f) => f.label === 'real');
const KINDS = drift.kinds.filter((k) => REAL.some((f) => f.kind === k.kind)).sort((a, b) => b.real - a.real);
const title = (k: string) => drift.kinds.find((x) => x.kind === k)?.title ?? k;
const NAMES: Record<string, string> = {
  github: 'GitHub', stripe: 'Stripe', box: 'Box', trello: 'Trello', gmail: 'Gmail', googlecalendar: 'Google Calendar',
  googledrive: 'Google Drive', googlesheets: 'Google Sheets', googledocs: 'Google Docs', googletasks: 'Google Tasks',
  youtube: 'YouTube', jira: 'Jira', discord: 'Discord', twilio: 'Twilio', slack: 'Slack',
};
const val = (v: unknown) => (Array.isArray(v) ? v.map((x) => `"${x}"`).join(', ') : String(v));

// Mix the feed so one app's 100 near-identical findings don't sit in a row.
function interleave(list: F[]) {
  const groups = new Map<string, F[]>();
  for (const f of list) groups.set(f.kind + f.toolkit, [...(groups.get(f.kind + f.toolkit) ?? []), f]);
  const qs = [...groups.values()];
  const out: F[] = [];
  for (let i = 0; out.length < list.length; i++) for (const q of qs) if (q[i]) out.push(q[i]);
  return out;
}

export default function DriftFeed() {
  const [kind, setKind] = useState<string | null>(null);
  const items = useMemo(() => interleave(REAL.filter((f) => !kind || f.kind === kind)), [kind]);
  const cols = [items.filter((_, i) => i % 2 === 0), items.filter((_, i) => i % 2 === 1)];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] gap-8 lg:gap-12">
      <div>
        <p className="text-[44px] font-light leading-none tracking-[-0.03em] num">{REAL.length}</p>
        <p className="mt-2 text-[14px] text-body leading-relaxed">
          confirmed places where a Composio tool disagrees with the vendor’s own API spec, across {drift.totals.toolkits} apps. Each one comes with a patch.
        </p>
        <div className="mt-6 flex flex-col items-start gap-1" role="group" aria-label="Filter by kind">
          <button onClick={() => setKind(null)} aria-pressed={!kind} className={`text-left text-[13px] px-2 py-1 rounded-[var(--radius)] ${!kind ? 'bg-black/[0.07] text-ink font-medium' : 'text-muted hover:text-ink'}`}>
            All kinds
          </button>
          {KINDS.map((k) => (
            <button
              key={k.kind}
              onClick={() => setKind(k.kind === kind ? null : k.kind)}
              aria-pressed={kind === k.kind}
              className={`w-full flex justify-between gap-3 text-left text-[13px] px-2 py-1 rounded-[var(--radius)] ${kind === k.kind ? 'bg-black/[0.07] text-ink font-medium' : 'text-muted hover:text-ink'}`}
            >
              <span>{k.title}</span>
              <span className="num text-faint">{k.real}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="group relative h-[560px] overflow-hidden rounded-[14px] border border-line bg-bg-subtle [mask-image:linear-gradient(to_bottom,transparent,black_12%,black_88%,transparent)]">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3">
          {cols.map((col, ci) => (
            <div key={`${kind}-${ci}`} className={`space-y-3 ${col.length > 4 ? 'feed-up motion-reduce:animate-none group-hover:[animation-play-state:paused]' : ''} ${ci === 1 ? 'hidden sm:block' : ''}`} style={{ animationDuration: `${Math.max(20, col.length * 4.5)}s` }}>
              {(col.length > 4 ? [...col, ...col] : col).map((f, i) => (
                <Card key={f.id + '-' + i} f={f} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Card({ f }: { f: F }) {
  const high = f.severity === 'high';
  return (
    <article className="rounded-[10px] border border-line bg-paper p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[12.5px] font-medium">{NAMES[f.toolkit] ?? f.toolkit}</span>
        <span className={`text-[11px] px-1.5 py-0.5 rounded-[2px] ${high ? 'bg-bad-tint text-bad' : 'bg-panel text-muted'}`}>{high ? 'High' : f.severity === 'medium' ? 'Medium' : 'Low'}</span>
      </div>
      <p className="mt-2 text-[13.5px] text-ink leading-snug">{title(f.kind)}</p>
      <p className="mt-1.5 font-mono text-[11.5px] text-muted break-all">{f.tool}</p>
      {f.param && f.tool_value != null && f.vendor_value != null && (
        <div className="mt-3 space-y-1 font-mono text-[11.5px] leading-relaxed break-words">
          <p><span className="text-faint">tool </span><span className="text-bad">{f.param}: {val(f.tool_value)}</span></p>
          <p><span className="text-faint">API  </span><span className="text-good">{f.vendor_param ?? f.param}: {val(f.vendor_value)}</span></p>
        </div>
      )}
      {f.note && <p className="mt-2.5 text-[12.5px] text-body leading-relaxed">{f.note}</p>}
    </article>
  );
}
