import Link from 'next/link';
import { fmt, healStats, results } from '@/lib/results';
import { drift } from '@/lib/drift';
import { NAV } from '@/lib/nav';
import Specimen from '@/components/Specimen';
import AsciiFlow from '@/components/AsciiFlow';
import OverviewBody from '@/components/OverviewBody';
import { Code } from '@/components/ui';

const W = 'w-full max-w-[1400px] mx-auto border-x border-line';
const P = 'px-6 sm:px-10';
const broken = results.providers.openai!.failing;

const STEPS = [
  { title: 'Find', value: fmt(broken), body: `tools in Composio’s catalog that ChatGPT can’t use, out of ${fmt(results.totalTools)}. Each one loaded through Composio’s own SDK, exactly as an app would.` },
  { title: 'Explain', value: '3', body: 'reasons they break: the SDK crashes, the AI rejects the inputs, or the AI rejects the name. Every tool gets the exact error.' },
  { title: 'Fix', value: fmt(healStats.fixed), body: 'tools repaired automatically and accepted by OpenAI, checked live. One line in an app, or one command in CI.' },
  { title: 'Watch', value: fmt(drift.totals.findings), body: `places where a tool no longer matches the vendor’s own API, across ${drift.totals.toolkits} apps. Each comes with a tested patch.` },
];

export default function Landing() {
  return (
    <div className="bg-bg">
      <nav className="sticky top-0 z-50 h-[52px] border-b border-line bg-bg">
        <div className={`${W} ${P} h-full flex items-center justify-between gap-6 relative`}>
          <Link href="/" className="text-[15px] font-semibold tracking-tight">
            tool check
          </Link>
          <div className="hidden lg:flex absolute left-1/2 -translate-x-1/2 items-center gap-8 text-[14px] font-medium text-body">
            <a href="#dashboard" className="hover:text-ink">Dashboard</a>
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#use" className="hover:text-ink">Use it</a>
            <a href="https://github.com/Jeremyliu-621/tool-conformance" className="hover:text-ink">GitHub</a>
          </div>
          <Link href="/dashboard" className="text-[14px] font-medium px-5 py-1.5 rounded-[var(--radius)] bg-peach border border-ink hover:bg-[#f2c4bf]">
            Open the dashboard
          </Link>
        </div>
      </nav>

      <section className="relative h-[86vh] min-h-[600px] max-h-[820px] border-b border-line overflow-hidden">
        <AsciiFlow className="absolute inset-0 w-full h-full" />
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_44%_40%_at_50%_50%,var(--bg)_55%,transparent_100%)]" />
        <div className="relative h-full flex flex-col items-center justify-center text-center px-6">
          <h1 className="text-[36px] sm:text-[48px] lg:text-[60px] font-light max-w-[17ch] text-balance">
            {fmt(broken)} broken Composio tools in. Working tools out.
          </h1>
          <p className="mt-5 text-[16px] text-[#646464] leading-relaxed max-w-[46ch]">
            Every tool in the catalog, checked through Composio’s own SDK. {fmt(healStats.fixed)} repaired automatically and accepted by ChatGPT.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/dashboard" className="btn">
              Open the dashboard
            </Link>
            <a href="#example" className="btn-quiet">
              See one fixed
            </a>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 px-6 sm:px-10 pb-6 flex justify-between text-[12.5px] font-mono" aria-hidden>
          <span className="text-bad bg-bg px-1.5 py-0.5 rounded-[var(--radius)]">← as Composio ships them</span>
          <span className="text-good bg-bg px-1.5 py-0.5 rounded-[var(--radius)]">after the fix →</span>
        </div>
      </section>

      <header id="dashboard" className="border-b border-line scroll-mt-[52px]">
        <div className={W}>
          <div className="px-4 sm:px-10 lg:px-16 pt-10 lg:pt-16 bg-[radial-gradient(120%_90%_at_20%_0%,#fbe3df_0%,#f3ece9_45%,#ecebf3_100%)] border-t border-line">
          <div className="relative mx-auto max-w-[1180px] rounded-t-[6px] border border-b-0 border-line-strong bg-paper overflow-hidden shadow-[0_2px_0_rgba(0,0,0,0.03),0_30px_70px_-30px_rgba(60,40,30,0.35)]">
            <div className="h-10 px-4 flex items-center gap-3 border-b border-line bg-paper">
              <span className="flex gap-1.5" aria-hidden>
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
              </span>
              <span className="mx-auto text-[12px] text-muted font-mono px-3 py-0.5 rounded-[var(--radius)] bg-panel">tool-conformance.vercel.app/dashboard</span>
            </div>
            <div className="flex h-[720px] overflow-hidden">
              <aside className="hidden lg:block w-[220px] shrink-0 bg-bg-subtle border-r border-line" aria-hidden>
                <p className="h-[52px] px-5 flex items-center border-b border-line text-[15px] font-semibold tracking-tight">tool check</p>
                <div className="px-2.5 pt-4">
                {NAV.map((g) => (
                  <div key={g.group} className="mb-5">
                    <p className="px-2 mb-2 label !text-faint">{g.group}</p>
                    {g.items.map(({ label, icon: Icon }, n) => (
                      <p
                        key={label}
                        className={`flex items-center gap-2.5 px-2 py-[5px] text-[14px] rounded-[var(--radius)] ${g.group === 'What breaks' && n === 0 ? 'bg-black/[0.07] font-medium' : 'text-muted'}`}
                      >
                        <Icon size={16} strokeWidth={1.6} className="text-muted" />
                        {label}
                      </p>
                    ))}
                  </div>
                ))}
                </div>
              </aside>
              <div className="flex-1 min-w-0 bg-paper">
                <p className="h-[52px] px-6 flex items-center border-b border-line text-[15px] font-medium">Overview</p>
                <div className="p-6">
                  <OverviewBody />
                </div>
              </div>
            </div>
            <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#f4ece8] to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-6 flex justify-center">
              <Link href="/dashboard" className="btn shadow-lg">
                Open the dashboard
              </Link>
            </div>
          </div>
          </div>
        </div>
      </header>

      <section id="example" className="border-b border-line scroll-mt-[52px]">
        <div className={W}>
          <div className={`${P} py-14 lg:py-16 border-b border-line`}>
            <h2 className="text-[26px]">One real tool, before and after</h2>
            <p className="mt-2 text-[15px] text-body max-w-[60ch]">Three tools from the catalog, one for each way a tool breaks. Flip between how Composio ships it and the fixed version.</p>
          </div>
          <div className="px-4 sm:px-10 py-12 lg:py-16 bg-bg-subtle">
            <div className="mx-auto max-w-[860px]">
              <Specimen />
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="border-b border-line scroll-mt-[52px]">
        <div className={`${W}`}>
          <div className={`${P} py-14 lg:py-16 border-b border-line`}>
            <h2 className="text-[26px]">How it works</h2>
          </div>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className={`${P} py-8 border-line ${i < 3 ? 'border-b lg:border-b-0' : ''} ${i % 2 === 0 ? 'sm:border-r' : ''} ${i === 1 ? 'lg:border-r' : ''} ${i < 2 ? 'sm:border-b lg:border-b-0' : 'sm:border-b-0'}`}>
                <span className="w-6 h-6 rounded-full border border-ink inline-flex items-center justify-center text-[12px] num">{i + 1}</span>
                <h3 className="mt-4 text-[17px]">{s.title}</h3>
                <p className={`mt-3 text-[28px] font-semibold num leading-none tracking-[-0.02em] ${i === 0 ? 'text-bad' : i === 2 ? 'text-good' : ''}`}>{s.value}</p>
                <p className="mt-2 text-[14px] text-body leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="use" className="border-b border-line scroll-mt-[52px]">
        <div className={`${W} grid grid-cols-1 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]`}>
          <div className={`${P} py-14 lg:py-16 border-b lg:border-b-0 lg:border-r border-line`}>
            <h2 className="text-[26px]">Use it</h2>
            <p className="mt-2 text-[15px] text-body leading-relaxed max-w-[42ch]">
              Fix tools as your app loads them, gate a deploy in CI, or let an agent check its own tools over MCP.
            </p>
            <Link href="/dashboard/fix" className="inline-block mt-4 text-[14px] font-medium underline underline-offset-4">
              All the ways to use it
            </Link>
          </div>
          <div className={`${P} py-14 lg:py-16 space-y-4 min-w-0`}>
            <div>
              <p className="text-[13px] text-muted mb-1.5">In an app: one option when loading tools</p>
              <Code>{`import { healSchema } from 'tool-conformance/modifier'

const tools = await composio.tools.get(userId, { toolkits: ['exa'] }, { modifySchema: healSchema })`}</Code>
            </div>
            <div>
              <p className="text-[13px] text-muted mb-1.5">In a terminal or CI</p>
              <Code>{`npx github:Jeremyliu-621/tool-conformance check exa
# 65 tools checked: 15 broken`}</Code>
            </div>
          </div>
        </div>
      </section>

      <footer>
        <div className={`${W} ${P} py-8 text-[13px] text-muted flex flex-wrap gap-x-8 gap-y-2`}>
          <span>Built by Jeremy Liu</span>
          <span>Independent, not affiliated with Composio</span>
          <span>Nothing was run against anyone’s account</span>
        </div>
      </footer>
    </div>
  );
}
