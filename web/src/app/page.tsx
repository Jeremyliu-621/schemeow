import Link from 'next/link';
import { fmt, healStats, results } from '@/lib/results';
import { drift } from '@/lib/drift';
import { NAV } from '@/lib/nav';
import Specimen from '@/components/Specimen';
import AsciiFlow from '@/components/AsciiFlow';
import OverviewBody from '@/components/OverviewBody';
import { Code } from '@/components/ui';
import AsciiTile, { type TileMode } from '@/components/AsciiTile';

const W = 'w-full max-w-[1400px] mx-auto border-x border-line';
const P = 'px-6 sm:px-10';
const broken = results.providers.openai!.failing;

const STEPS: { mode: TileMode; title: string; value: string; tone: string; body: string }[] = [
  { mode: 'find', title: 'Find', value: fmt(broken), tone: 'text-bad', body: `tools ChatGPT can’t use, out of ${fmt(results.totalTools)}. Each loaded through Composio’s own SDK and given its exact error.` },
  { mode: 'fix', title: 'Fix', value: fmt(healStats.fixed), tone: 'text-good', body: 'repaired automatically and accepted by OpenAI, checked live. Most accept exactly the same inputs as before.' },
  { mode: 'watch', title: 'Watch', value: fmt(drift.totals.findings), tone: 'text-[#9a6a1c]', body: `places a tool no longer matches its vendor’s own API, across ${drift.totals.toolkits} apps. Each comes with a tested patch.` },
];

function Head({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="px-6 pt-24 lg:pt-32 pb-12 lg:pb-16 flex flex-col items-center text-center">
      <h2 className="text-[32px] sm:text-[40px] lg:text-[46px] font-light max-w-[20ch] text-balance">{title}</h2>
      <p className="mt-4 text-[16px] text-[#646464] leading-relaxed max-w-[52ch]">{children}</p>
    </div>
  );
}

type TLine = [string, 'cmd' | 'bad' | 'good' | 'dim' | 'sum'];
const TERMINAL: TLine[] = [
  ['$ npx github:Jeremyliu-621/tool-conformance check exa', 'cmd'],
  ['✗ EXA_CANCEL_WEBSET', 'bad'],
  ['    openai    Composio\'s SDK throws before sending: Invalid pattern regular expression "^(?!\\\\.{1,2}$)[A-Za-z0-9._:-]+$" at properties.id: native fallback requires maxLength at most 1000', 'dim'],
  ['✗ EXA_CANCEL_WEBSET_ENRICHMENT', 'bad'],
  ['✗ EXA_CANCEL_WEBSET_SEARCH', 'bad'],
  ['  …', 'dim'],
  ['65 tools checked against openai, anthropic, gemini: 15 broken', 'sum'],
  ['', 'dim'],
  ['$ npx github:Jeremyliu-621/tool-conformance heal exa --out fixed.json', 'cmd'],
  ['✓ EXA_CANCEL_WEBSET', 'good'],
  ['    exact  regex_rewritten at properties.id: Composio\'s SDK refuses it: native fallback requires maxLength at most 1000', 'dim'],
  ['✓ EXA_CANCEL_WEBSET_ENRICHMENT', 'good'],
  ['✓ EXA_CANCEL_WEBSET_SEARCH', 'good'],
  ['  …', 'dim'],
  ['65 tools, 15 broken, 15 healed -> fixed.json', 'sum'],
];
const TONE = { cmd: 'text-ink', bad: 'text-bad', good: 'text-good', dim: 'text-faint', sum: 'text-body' };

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

      <section id="dashboard" className="relative border-b border-line scroll-mt-[52px] overflow-hidden">
        <Head title="The whole catalog, on one screen">Which apps break, why, and how many can be fixed. This is the live dashboard.</Head>
        <div className="relative px-4 sm:px-10 lg:px-16">
          <AsciiFlow className="absolute inset-0 w-full h-full" fade={0.35} clearCenter={false} />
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
            <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg via-bg/70 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-6 flex justify-center">
              <Link href="/dashboard" className="btn shadow-lg">
                Open the dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="example" className="border-b border-line scroll-mt-[52px]">
        <Head title="One real tool, before and after">Three tools from the catalog, one for each way a tool breaks. Flip between how Composio ships it and the fixed version.</Head>
        <div className="px-4 sm:px-10 pb-24 lg:pb-32">
          <div className="mx-auto max-w-[880px]">
            <Specimen />
          </div>
        </div>
      </section>

      <section id="how" className="border-b border-line scroll-mt-[52px]">
        <Head title="Find it. Fix it. Keep watching.">Every tool is loaded the way an app would load it. What breaks gets fixed. What drifts from the vendor’s API gets flagged with a patch.</Head>
        <ol className="mx-auto max-w-[1180px] px-6 sm:px-10 pb-24 lg:pb-32 grid grid-cols-1 md:grid-cols-3 gap-6">
          {STEPS.map((s) => (
            <li key={s.title} className="border border-line rounded-[var(--radius)] bg-paper overflow-hidden">
              <AsciiTile mode={s.mode} className="w-full h-[150px] border-b border-line bg-bg-subtle" />
              <div className="p-6">
                <p className="label">{s.title}</p>
                <p className={`mt-3 text-[40px] font-light num leading-none tracking-[-0.03em] ${s.tone}`}>{s.value}</p>
                <p className="mt-3 text-[14px] text-body leading-relaxed">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="use" className="border-b border-line scroll-mt-[52px]">
        <Head title="One line in your app">
          Pass the fixer when you load tools and broken ones are repaired on the way in. Or run the same check in CI, or hand it to an agent over MCP.{' '}
          <Link href="/dashboard/fix" className="underline underline-offset-4 hover:text-ink">
            All the ways to use it
          </Link>
        </Head>
        <div className="mx-auto max-w-[980px] px-6 sm:px-10 pb-24 lg:pb-32 space-y-5">
          <Code>{`import { healSchema } from 'tool-conformance/modifier'

const tools = await composio.tools.get(userId, { toolkits: ['exa'] }, { modifySchema: healSchema })`}</Code>
          <div className="rounded-[6px] border border-line-strong bg-paper overflow-hidden shadow-[0_1px_0_rgba(0,0,0,0.04),0_12px_40px_-12px_rgba(0,0,0,0.12)]">
            <div className="h-9 px-4 flex items-center border-b border-line bg-bg-subtle">
              <span className="flex gap-1.5" aria-hidden>
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
              </span>
              <span className="mx-auto text-[12px] text-muted">Terminal: real output for Exa</span>
            </div>
            <pre className="px-5 py-4 font-mono text-[12.5px] leading-[1.75] overflow-x-auto">
              {TERMINAL.map(([text, tone], i) => (
                <div key={i} className={`${TONE[tone]} ${tone === 'sum' ? 'font-medium' : ''} whitespace-pre`}>
                  {text || ' '}
                </div>
              ))}
            </pre>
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
