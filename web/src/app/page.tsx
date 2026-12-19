import Link from 'next/link';
import { fmt, healStats, results } from '@/lib/results';
import { drift } from '@/lib/drift';
import { NAV } from '@/lib/nav';
import Specimen from '@/components/Specimen';
import OverviewBody from '@/components/OverviewBody';
import { Code } from '@/components/ui';

// Layout after straw, spaced like elevenlabs.io: one idea per section, a short headline on the
// left and one paragraph on the right, then one large visual. Lots of room between sections.
const W = 'w-full max-w-[1200px] mx-auto px-6 sm:px-10';
const broken = results.providers.openai!.failing;

const STEPS = [
  { title: 'Find', value: fmt(broken), tone: 'text-bad', body: 'tools ChatGPT can’t use, loaded through Composio’s own SDK.' },
  { title: 'Fix', value: fmt(healStats.fixed), tone: 'text-good', body: 'repaired automatically and accepted by OpenAI, checked live.' },
  { title: 'Watch', value: fmt(drift.totals.findings), tone: '', body: `places a tool no longer matches its vendor’s API, in ${drift.totals.toolkits} apps.` },
];

function SectionHead({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-16 items-end">
      <h2 className="text-[32px] sm:text-[40px] max-w-[16ch]">{title}</h2>
      <div className="text-[16px] text-body leading-relaxed max-w-[46ch]">{children}</div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="bg-bg">
      <nav className="sticky top-0 z-50 h-[60px] bg-bg/90 backdrop-blur">
        <div className={`${W} h-full flex items-center justify-between gap-6`}>
          <Link href="/" className="text-[15px] font-semibold tracking-tight">
            tool check
          </Link>
          <div className="hidden md:flex items-center gap-8 text-[14px] text-body">
            <a href="#dashboard" className="hover:text-ink">Dashboard</a>
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#use" className="hover:text-ink">Use it</a>
            <a href="https://github.com/Jeremyliu-621/tool-conformance" className="hover:text-ink">GitHub</a>
          </div>
          <Link href="/dashboard" className="text-[14px] font-medium px-4 py-1.5 rounded-[var(--radius)] bg-peach border border-ink hover:bg-[#f2c4bf]">
            Open the dashboard
          </Link>
        </div>
      </nav>

      <header className={`${W} pt-20 sm:pt-28 pb-14`}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-16 items-end">
          <div>
            <h1 className="text-[40px] sm:text-[52px] lg:text-[58px] font-light max-w-[13ch]">{fmt(broken)} Composio tools don’t work with ChatGPT.</h1>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/dashboard" className="btn">
                Open the dashboard
              </Link>
              <a href="#use" className="btn-quiet">
                Use it in your app
              </a>
            </div>
          </div>
          <p className="text-[16px] text-body leading-relaxed max-w-[42ch] md:pb-2">
            This finds every one, says exactly why, and fixes {fmt(healStats.fixed)} of them automatically. Below is a real one, before and after.
          </p>
        </div>
      </header>

      <section className={`${W} pb-32 sm:pb-40`}>
        <Specimen />
      </section>

      <section id="dashboard" className="scroll-mt-[60px] pb-32 sm:pb-40">
        <div className={W}>
          <SectionHead title="The whole catalog, on one screen">
            Which apps break, why, and how many can be fixed. This is the live dashboard, not a mockup.
          </SectionHead>

          <div className="mt-14 relative rounded-[6px] border border-line-strong bg-paper overflow-hidden shadow-[0_1px_0_rgba(0,0,0,0.04),0_24px_60px_-28px_rgba(0,0,0,0.18)]">
            <div className="h-10 px-4 flex items-center border-b border-line">
              <span className="flex gap-1.5" aria-hidden>
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
              </span>
            </div>
            <div className="flex h-[640px] overflow-hidden">
              <aside className="hidden lg:block w-[210px] shrink-0 bg-bg-subtle border-r border-line" aria-hidden>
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
                          <Icon size={16} strokeWidth={1.6} />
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
            <div className="absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-bg via-bg/80 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-8 flex justify-center">
              <Link href="/dashboard" className="btn">
                Open the dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-[60px] pb-32 sm:pb-40">
        <div className={W}>
          <SectionHead title="Find it, fix it, keep watching">
            Every tool is loaded through Composio’s SDK and sent to the AI, exactly as an app would. What breaks gets fixed. What drifts from the vendor’s API gets
            flagged with a tested patch.
          </SectionHead>
          <ol className="mt-16 grid grid-cols-1 sm:grid-cols-3 gap-12 sm:gap-10">
            {STEPS.map((s) => (
              <li key={s.title} className="border-t border-line pt-6">
                <p className="text-[14px] text-muted">{s.title}</p>
                <p className={`mt-4 text-[44px] font-light num leading-none tracking-[-0.03em] ${s.tone}`}>{s.value}</p>
                <p className="mt-4 text-[15px] text-body leading-relaxed max-w-[30ch]">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="use" className="scroll-mt-[60px] pb-32 sm:pb-40">
        <div className={W}>
          <SectionHead title="One line in your app">
            Pass the fixer when you load tools. Broken tools get repaired on the way in. There is also a CLI for CI and an MCP server for agents.{' '}
            <Link href="/dashboard/fix" className="underline underline-offset-4 hover:text-ink">
              All the ways to use it
            </Link>
          </SectionHead>
          <div className="mt-14">
            <Code>{`import { healSchema } from 'tool-conformance/modifier'

const tools = await composio.tools.get(userId, { toolkits: ['exa'] }, { modifySchema: healSchema })`}</Code>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className={`${W} py-10 text-[13px] text-muted flex flex-wrap gap-x-8 gap-y-2`}>
          <span>Built by Jeremy Liu</span>
          <span>Independent, not affiliated with Composio</span>
          <span>Nothing was run against anyone’s account</span>
        </div>
      </footer>
    </div>
  );
}
