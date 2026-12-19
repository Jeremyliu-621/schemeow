import Link from 'next/link';
import { BUCKETS, PROVIDERS, REASONS, checkedProviders, failingAnywhere, fmt, results } from '@/lib/results';
import { KpiTile, Legend, Row, RowGroup, Section, StackedBar, Status } from '@/components/ui';

const total = results.totalTools;
const appsBroken = Object.values(results.toolkits).filter((t) => Object.keys(t.failing).length).length;
const sdkLost = Math.min(...checkedProviders.map((p) => results.providers[p.id]!.buckets.sdk));
const maxFailing = Math.max(...checkedProviders.map((p) => results.providers[p.id]!.failing));
const worst = (t: (typeof results.toolkits)[string]) => Math.max(0, ...Object.values(t.failing));
const topApps = Object.entries(results.toolkits)
  .filter(([, t]) => worst(t))
  .sort((a, b) => worst(b[1]) - worst(a[1]))
  .slice(0, 8);
const POPULAR = ['gmail', 'github', 'slack', 'notion', 'hubspot', 'googlecalendar', 'linear', 'jira'].filter((s) => results.toolkits[s]);
const pct = (n: number) => `${((n / total) * 100).toFixed(1)}%`;

export default function Overview() {
  return (
    <div className="space-y-10">
      <p className="text-[15px] text-body max-w-[75ch] leading-relaxed">
        Every tool in Composio&apos;s catalog was loaded through Composio&apos;s SDK, exactly as a developer would, then sent to each AI to see whether it would accept it.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiTile label="Tools checked" value={fmt(total)} note={`From ${fmt(results.totalToolkits)} apps`} />
        <KpiTile label="Unusable somewhere" value={fmt(failingAnywhere)} unit={pct(failingAnywhere)} note="Fail on at least one AI" tone="#b4483d" />
        <KpiTile label="Apps affected" value={fmt(appsBroken)} unit={`of ${fmt(results.totalToolkits)}`} note="Have at least one broken tool" />
        <KpiTile label="Lost in Composio’s SDK" value={fmt(sdkLost)} note="Crash before any AI sees them" />
      </div>

      <Section label="By AI" trailing={<Legend />}>
        <RowGroup>
          {PROVIDERS.map((p) => {
            const r = results.providers[p.id];
            return (
              <Row key={p.id} className="grid grid-cols-[100px_1fr] sm:grid-cols-[140px_1fr_160px] gap-x-6 gap-y-2 items-center">
                <div>
                  <p className="text-[14px] font-medium">{p.name}</p>
                  <p className="text-[12px] text-muted">{p.model}</p>
                </div>
                {r ? (
                  <>
                    <StackedBar buckets={r.buckets} max={maxFailing} height={10} />
                    <p className="col-start-2 sm:col-start-3 text-[14px] num sm:text-right">
                      <span className="font-medium">{fmt(r.failing)}</span> <span className="text-muted">unusable · {pct(r.failing)}</span>
                    </p>
                  </>
                ) : (
                  <p className="text-[13px] text-muted sm:col-span-2">Check still running. This row fills in when it finishes.</p>
                )}
              </Row>
            );
          })}
        </RowGroup>
      </Section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Section label="Most broken apps" trailing={<Link href="/dashboard/apps" className="text-[13px] text-muted hover:text-ink">All apps</Link>}>
          <RowGroup>
            {topApps.map(([slug, t]) => (
              <Row key={slug} className="flex items-center justify-between gap-4">
                <Link href={`/dashboard/apps?app=${slug}`} className="font-mono text-[13px] truncate hover:underline">
                  {slug}
                </Link>
                <Status broken={worst(t)} total={t.tools} />
              </Row>
            ))}
          </RowGroup>
        </Section>

        <Section label="Why tools break" trailing={<Link href="/dashboard/reasons" className="text-[13px] text-muted hover:text-ink">Details</Link>}>
          <RowGroup>
            {REASONS.map((r) => {
              const b = BUCKETS.find((x) => x.id === r.bucket)!;
              return (
                <Row key={r.bucket} className="flex gap-3">
                  <span className="mt-1.5 w-2.5 h-2.5 rounded-[2px] shrink-0" style={{ background: b.color }} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[14px] font-medium">{r.title}</p>
                    <p className="text-[13px] text-muted num mt-0.5">{checkedProviders.map((p) => `${p.name} ${fmt(results.providers[p.id]!.buckets[r.bucket])}`).join(' · ')}</p>
                  </div>
                </Row>
              );
            })}
          </RowGroup>
        </Section>
      </div>

      <Section label="Popular apps">
        <RowGroup>
          <Row className="hidden sm:grid grid-cols-[1fr_repeat(3,140px)] text-[12px] text-muted bg-bg-subtle">
            <span>App</span>
            {PROVIDERS.map((p) => (
              <span key={p.id}>{p.name}</span>
            ))}
          </Row>
          {POPULAR.map((slug) => {
            const t = results.toolkits[slug];
            return (
              <Row key={slug} className="grid grid-cols-[1fr] sm:grid-cols-[1fr_repeat(3,140px)] gap-y-1 items-center">
                <span className="font-mono text-[13px]">
                  {slug} <span className="font-sans text-muted text-[12px]">{fmt(t.tools)} tools</span>
                </span>
                {PROVIDERS.map((p) => (
                  <span key={p.id} className="flex gap-2 items-center">
                    <span className="sm:hidden text-[12px] text-muted w-16">{p.name}</span>
                    <Status broken={results.providers[p.id] ? (t.failing[p.id] ?? 0) : undefined} />
                  </span>
                ))}
              </Row>
            );
          })}
        </RowGroup>
      </Section>
    </div>
  );
}
