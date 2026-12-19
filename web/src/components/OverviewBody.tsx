import Link from 'next/link';
import { APP_HEALTH, GEMINI_NOTE, PROVIDERS, checkedProviders, fmt, healStats, results } from '@/lib/results';
import { drift, SEVERITY } from '@/lib/drift';
import { Flow, Legend, Meter, Panel, Pill, StackedBar, Status } from '@/components/ui';

const total = results.totalTools;
const openai = results.providers.openai!;
const maxFailing = Math.max(...checkedProviders.map((p) => results.providers[p.id]!.failing));

const attention = Object.entries(APP_HEALTH)
  .sort((a, b) => b[1].broken - a[1].broken)
  .slice(0, 10);
const appsBroken = Object.keys(APP_HEALTH).length;
const sdkApps = Object.values(APP_HEALTH).filter((a) => a.sdk).length;

const POPULAR = ['gmail', 'github', 'slack', 'notion', 'hubspot', 'googlecalendar', 'linear', 'jira', 'exa'].filter((s) => results.toolkits[s]);
const topKinds = [...drift.kinds].sort((a, b) => b.count - a.count).slice(0, 4);
const maxKind = topKinds[0]?.count ?? 1;

export default function OverviewBody() {
  return (
    <div className="space-y-6">
      <Flow
        steps={[
          { value: fmt(total), label: 'tools checked', sub: `every tool in ${fmt(results.totalToolkits)} apps` },
          { value: fmt(openai.failing), label: 'break with ChatGPT', sub: `${((openai.failing / total) * 100).toFixed(1)}% of the catalog`, tone: 'bad' },
          { value: fmt(healStats.fixed), label: 'fixed automatically', sub: 'and accepted by OpenAI, checked live', tone: 'good' },
          { value: fmt(healStats.before - healStats.fixed), label: 'still broken', sub: 'too big for any model, or too deep' },
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] gap-6 items-start">
        <Panel
          title="Apps that need attention"
          note={`${appsBroken} apps have a broken tool. In ${sdkApps} of them, one bad tool makes the whole app fail to load.`}
          aside={<Link href="/dashboard/apps" className="text-[13px] text-muted hover:text-ink underline underline-offset-2">All apps</Link>}
          flush
        >
          <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_88px_130px_minmax(0,1.1fr)] gap-4 px-5 py-2 text-[12px] text-muted bg-bg-subtle border-b border-line">
            <span>App</span>
            <span className="text-right">Broken</span>
            <span>Fix</span>
            <span>Effect</span>
          </div>
          {attention.map(([slug, a]) => (
            <Link
              key={slug}
              href={`/dashboard/apps?app=${slug}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_88px_130px_minmax(0,1.1fr)] gap-x-4 gap-y-1 items-center px-5 py-2.5 border-b border-line last:border-b-0 hover:bg-bg-subtle"
            >
              <span className="font-mono text-[13px] truncate">{slug}</span>
              <span className="text-[13px] num text-right text-bad">
                {fmt(a.broken)}
                <span className="text-muted"> / {fmt(results.toolkits[slug]?.tools ?? 0)}</span>
              </span>
              <span className="hidden sm:block text-[12.5px] num">
                {a.fixed === a.broken ? <span className="text-good">All fixable</span> : <span className="text-body">{fmt(a.fixed)} of {fmt(a.broken)} fixable</span>}
              </span>
              <span className="hidden sm:block">
                {a.sdk ? <Pill tone="bad">Whole app fails to load</Pill> : <Pill tone="plain">Some tools rejected</Pill>}
              </span>
            </Link>
          ))}
        </Panel>

        <div className="space-y-4">
          <Panel title="By AI" note="Broken tools per AI, by reason" aside={<Link href="/dashboard/reasons" className="text-[13px] text-muted hover:text-ink underline underline-offset-2">Why</Link>}>
            <ul className="space-y-3">
              {PROVIDERS.map((p) => {
                const r = results.providers[p.id];
                return (
                  <li key={p.id}>
                    <div className="flex items-baseline justify-between text-[13.5px] mb-1.5">
                      <span className="font-medium">{p.name}</span>
                      {r ? <span className="num text-body">{fmt(r.failing)} broken</span> : <span className="text-warn text-[12.5px]">Partial</span>}
                    </div>
                    {r ? <StackedBar buckets={r.buckets} max={maxFailing} height={8} /> : <p className="text-[12.5px] text-muted">{GEMINI_NOTE}</p>}
                  </li>
                );
              })}
            </ul>
            <div className="mt-4">
              <Legend />
            </div>
          </Panel>

          <Panel
            title="API drift"
            note={`${fmt(drift.totals.findings)} places where a tool disagrees with the vendor’s own API, in ${drift.totals.toolkits} apps`}
            aside={<Link href="/dashboard/drift" className="text-[13px] text-muted hover:text-ink underline underline-offset-2">See all</Link>}
          >
            <ul className="space-y-2.5">
              {topKinds.map((k) => (
                <li key={k.kind} className="grid grid-cols-[minmax(0,1fr)_72px_36px] gap-3 items-center text-[13px]">
                  <span className="truncate" title={k.title}>{k.title}</span>
                  <Meter value={k.count} max={maxKind} color={SEVERITY[k.severity].color} />
                  <span className="num text-right">{k.count}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12.5px] text-muted">
              <span className="text-bad font-medium">{drift.totals.high} high severity</span>: calls that fail, or do something the agent didn’t ask for.
            </p>
          </Panel>
        </div>
      </div>

      <Panel title="Popular apps" note="Look up an app you use. Click one for its broken tools." flush>
        <div className="hidden sm:grid grid-cols-[minmax(0,1fr)_80px_repeat(3,130px)] gap-4 px-5 py-2 text-[12px] text-muted bg-bg-subtle border-b border-line">
          <span>App</span>
          <span className="text-right">Tools</span>
          {PROVIDERS.map((p) => (
            <span key={p.id}>{p.name}</span>
          ))}
        </div>
        {POPULAR.map((slug) => {
          const t = results.toolkits[slug];
          return (
            <Link
              key={slug}
              href={`/dashboard/apps?app=${slug}`}
              className="grid grid-cols-[minmax(0,1fr)_auto] sm:grid-cols-[minmax(0,1fr)_80px_repeat(3,130px)] gap-x-4 gap-y-1 items-center px-5 py-2.5 border-b border-line last:border-b-0 hover:bg-bg-subtle"
            >
              <span className="font-mono text-[13px]">{slug}</span>
              <span className="text-[13px] text-muted num text-right">{fmt(t.tools)}</span>
              {PROVIDERS.map((p) => (
                <span key={p.id} className="hidden sm:block">
                  <Status broken={results.providers[p.id] ? (t.failing[p.id] ?? 0) : undefined} />
                </span>
              ))}
            </Link>
          );
        })}
      </Panel>
    </div>
  );
}
