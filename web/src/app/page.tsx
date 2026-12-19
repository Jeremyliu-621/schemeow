import Link from 'next/link';
import { PROVIDERS, checkedProviders, failingAnywhere, fmt, results } from '@/lib/results';
import { KpiTile, Legend, Row, RowGroup, StackedBar } from '@/components/ui';

const W = 'w-full max-w-[1400px] mx-auto border-x border-line';
const total = results.totalTools;
const appsBroken = Object.values(results.toolkits).filter((t) => Object.keys(t.failing).length).length;
const maxFailing = Math.max(...checkedProviders.map((p) => results.providers[p.id]!.failing));

function Cta({ children = 'Open the dashboard' }: { children?: React.ReactNode }) {
  return (
    <Link href="/dashboard" className="inline-block px-5 py-2.5 rounded-[var(--radius)] text-[14px] font-medium bg-peach text-ink border border-ink hover:bg-[#f2c4bf] transition-colors">
      {children}
    </Link>
  );
}

export default function Landing() {
  return (
    <div className="bg-bg">
      <nav className="fixed top-0 w-full z-50 h-[52px] border-b border-line bg-bg">
        <div className={`${W} h-full flex items-center justify-between px-6 sm:px-10 relative`}>
          <Link href="/" className="text-[15px] font-semibold tracking-tight">
            tool check
          </Link>
          <div className="hidden lg:flex absolute left-1/2 -translate-x-1/2 items-center gap-8 text-[14px] font-medium text-body">
            <Link href="/dashboard" className="hover:text-ink">Dashboard</Link>
            <Link href="/dashboard/apps" className="hover:text-ink">Apps</Link>
            <Link href="/dashboard/reasons" className="hover:text-ink">Reasons</Link>
            <a href="#how" className="hover:text-ink">How it works</a>
          </div>
          <Link href="/dashboard" className="text-[14px] font-medium px-5 py-1.5 rounded-[var(--radius)] bg-peach border border-ink">
            Dashboard
          </Link>
        </div>
      </nav>

      <section className="pt-[52px] w-full border-b border-line">
        <div className={`${W} flex flex-col lg:flex-row`}>
          <div className="w-full lg:w-[65%] border-b lg:border-b-0 lg:border-r border-line px-6 sm:px-10 py-8 lg:py-10">
            <h1 className="text-3xl sm:text-4xl lg:text-[34px] font-normal tracking-tight leading-[1.05]">Do Composio&apos;s tools actually work with your AI?</h1>
            <div className="mt-5">
              <Cta />
            </div>
          </div>
          <div className="w-full lg:w-[35%] px-6 sm:px-10 py-8 lg:py-10 flex items-center">
            <p className="text-[#646464] text-[15px] leading-relaxed max-w-[340px]">
              All {fmt(total)} tools in the catalog, loaded through Composio&apos;s SDK and checked against ChatGPT, Claude and Gemini.
            </p>
          </div>
        </div>
      </section>

      {/* Preview window: the real overview numbers, framed like an app window. */}
      <section className="w-full border-b border-line">
        <div className={`${W} px-4 sm:px-8 py-8 sm:py-12 lg:py-16`}>
          <Link href="/dashboard" className="block rounded-[6px] border border-line-strong bg-card shadow-[0_1px_0_rgba(0,0,0,0.04),0_12px_40px_-12px_rgba(0,0,0,0.12)] overflow-hidden hover:border-ink transition-colors">
            <div className="h-9 px-4 flex items-center gap-2 border-b border-line bg-bg-subtle">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e7e5e4]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#e7e5e4]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#e7e5e4]" />
              <span className="ml-3 text-[12px] text-muted">Overview</span>
            </div>
            <div className="p-5 sm:p-8 space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <KpiTile label="Tools checked" value={fmt(total)} note={`From ${fmt(results.totalToolkits)} apps`} />
                <KpiTile label="Unusable somewhere" value={fmt(failingAnywhere)} note="Fail on at least one AI" tone="#b4483d" />
                <KpiTile label="Apps affected" value={fmt(appsBroken)} note="Have a broken tool" />
                <KpiTile label="AIs checked" value={`${checkedProviders.length} of 3`} note={checkedProviders.length < 3 ? 'The rest are running' : 'All done'} />
              </div>
              <RowGroup>
                {PROVIDERS.map((p) => {
                  const r = results.providers[p.id];
                  return (
                    <Row key={p.id} className="grid grid-cols-[90px_1fr_auto] sm:grid-cols-[120px_1fr_140px] gap-4 items-center">
                      <span className="text-[14px] font-medium">{p.name}</span>
                      {r ? <StackedBar buckets={r.buckets} max={maxFailing} height={10} /> : <span className="text-[13px] text-muted">checking…</span>}
                      <span className="text-[13px] text-right num">{r ? `${fmt(r.failing)} unusable` : ''}</span>
                    </Row>
                  );
                })}
              </RowGroup>
              <Legend />
            </div>
          </Link>
        </div>
      </section>

      <section id="how" className="w-full border-b border-line scroll-mt-[52px]">
        <div className={`${W}`}>
          <div className="px-6 sm:px-10 py-8 border-b border-line">
            <h2 className="text-[26px]">How it works</h2>
          </div>
          <ol className="grid grid-cols-1 md:grid-cols-3">
            {[
              ['Download the catalog', `All ${fmt(total)} tools from Composio’s API: each one’s name and the description of its inputs.`],
              ['Load each tool like a developer would', 'Through Composio’s own SDK and its OpenAI, Anthropic and Google adapters, so what gets checked is exactly what an app would send.'],
              ['Ask each AI to accept it', 'A request that checks the tool definitions but generates almost nothing. Refused batches are split in half until the one bad tool is found.'],
            ].map(([t, b], i) => (
              <li key={t} className={`px-6 sm:px-10 py-8 ${i < 2 ? 'border-b md:border-b-0 md:border-r border-line' : ''}`}>
                <span className="w-6 h-6 rounded-full border border-ink inline-flex items-center justify-center text-[12px] num">{i + 1}</span>
                <h3 className="mt-4 text-[17px]">{t}</h3>
                <p className="mt-2 text-[14px] text-body leading-relaxed">{b}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="w-full border-b border-line">
        <div className={`${W} px-6 sm:px-10 py-12 flex flex-col sm:flex-row sm:items-center justify-between gap-6`}>
          <p className="text-[22px] font-light tracking-tight max-w-[36ch]">Look up any app and see which of its tools break, and why.</p>
          <Cta>Look up an app</Cta>
        </div>
      </section>

      <footer className="w-full">
        <div className={`${W} px-6 sm:px-10 py-8 text-[13px] text-muted flex flex-wrap gap-x-8 gap-y-2`}>
          <span>Built by Jeremy Liu</span>
          <span>Independent; not affiliated with Composio</span>
          <span>Nothing was run against anyone&apos;s account</span>
        </div>
      </footer>
    </div>
  );
}
