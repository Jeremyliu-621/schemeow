import Link from 'next/link';
import { fmt, healStats, results } from '@/lib/results';
import { NAV } from '@/lib/nav';
import DriftFeed from '@/components/DriftFeed';
import Upstream from '@/components/Upstream';
import Proof from '@/components/Proof';
import ToolJourney from '@/components/ToolJourney';
import UseExplorer from '@/components/UseExplorer';
import AsciiFlow from '@/components/AsciiFlow';
import FooterMark from '@/components/FooterMark';
import OverviewBody from '@/components/OverviewBody';

const W = 'w-full max-w-[1400px] mx-auto border-x border-line';
const P = 'px-6 sm:px-10';
const broken = results.providers.openai!.failing;

function Band({ id, title, children, body, dark, stage }: { id: string; title: string; children: React.ReactNode; body: React.ReactNode; dark?: boolean; stage?: boolean }) {
  return (
    <section id={id} className={`scroll-mt-[52px] overflow-x-clip ${dark ? 'theme-dark' : 'border-b border-line'}`}>
      <div className={dark ? 'w-full max-w-[1400px] mx-auto' : W}>
        <div className="px-6 pt-24 lg:pt-32 pb-12 lg:pb-16 flex flex-col items-center text-center">
          <h2 className="text-[34px] sm:text-[42px] lg:text-[48px] max-w-[22ch] text-balance">{title}</h2>
          <p className="mt-4 text-[16px] sm:text-[17px] text-body max-w-[58ch] leading-relaxed text-balance">{body}</p>
        </div>
        <div className="px-4 sm:px-10 pb-24 lg:pb-32">
          {stage ? <div className="stage rounded-[20px] border border-line px-4 py-8 sm:p-10 lg:p-14">{children}</div> : children}
        </div>
      </div>
    </section>
  );
}

export default function Landing() {
  return (
    <div className="bg-bg">
      <nav className="sticky top-0 z-50 h-[52px] border-b border-line bg-bg">
        <div className={`${W} ${P} h-full flex items-center justify-between gap-6 relative`}>
          <Link href="/" className="text-[15px] font-semibold tracking-tight">
            <span className="font-mono text-[13px] font-normal text-bad mr-1.5 tracking-[-0.12em]" aria-hidden>=^.^=</span>schemeow
          </Link>
          <div className="hidden lg:flex absolute left-1/2 -translate-x-1/2 items-center gap-8 text-[14px] font-medium text-body">
            <a href="#dashboard" className="hover:text-ink">Dashboard</a>
            <a href="#how" className="hover:text-ink">How it works</a>
            <a href="#use" className="hover:text-ink">Use it</a>
            <a href="#drift" className="hover:text-ink">API drift</a>
            <a href="#upstream" className="hover:text-ink">Upstream fix</a>
            <a href="https://github.com/Jeremyliu-621/schemeow" className="hover:text-ink">GitHub</a>
          </div>
          <Link href="/dashboard" className="text-[14px] font-medium px-5 py-1.5 rounded-[var(--radius)] bg-peach border border-ink hover:bg-[#f2c4bf]">
            Open the dashboard
          </Link>
        </div>
      </nav>

      <section className="relative h-[86vh] min-h-[600px] max-h-[820px] overflow-hidden">
        <AsciiFlow className="absolute inset-0 w-full h-full" />
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent to-bg" />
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
            <a href="#how" className="btn-quiet">
              See one fixed
            </a>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0 px-6 sm:px-10 pb-28 lg:pb-32 flex justify-between text-[12.5px] font-mono" aria-hidden>
          <span className="text-bad bg-bg px-1.5 py-0.5 rounded-[var(--radius)]">← as Composio ships them</span>
          <span className="text-good bg-bg px-1.5 py-0.5 rounded-[var(--radius)]">after the fix →</span>
        </div>
      </section>

      <header id="dashboard" className="relative z-10 -mt-16 lg:-mt-24 border-b border-line scroll-mt-[52px]">
        <div className={W}>
          <div className="px-4 sm:px-10 pb-24 lg:pb-32">
          <div className="relative rounded-[20px] border border-line-strong bg-paper overflow-hidden shadow-[0_2px_0_rgba(0,0,0,0.03),0_30px_70px_-30px_rgba(60,40,30,0.35)]">
            <div className="h-11 px-5 flex items-center gap-3 border-b border-line bg-paper">
              <span className="flex gap-1.5" aria-hidden>
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
                <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
              </span>
              <span className="mx-auto text-[12px] text-muted font-mono px-3 py-0.5 rounded-[var(--radius)] bg-panel">schemeow.vercel.app/dashboard</span>
            </div>
            <div className="flex h-[720px] overflow-hidden">
              <aside className="hidden lg:block w-[220px] shrink-0 bg-bg-subtle border-r border-line" aria-hidden>
                <p className="h-[52px] px-5 flex items-center border-b border-line text-[15px] font-semibold tracking-tight"><span className="font-mono text-[13px] font-normal text-bad mr-1.5 tracking-[-0.12em]" aria-hidden>=^.^=</span>schemeow</p>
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
        </div>
      </header>

      <Band id="how" stage title="What happens to one tool" body="A real tool from the catalog goes through the same checks an app would hit. When one fails, the fixer rewrites the tool and the checks run again.">
        <ToolJourney />
      </Band>

      <Band id="use" title="Use it" body="The same checker and fixer, wherever your tools are loaded.">
        <UseExplorer />
      </Band>

      <Band id="drift" dark title="Where tools disagree with the vendor’s API" body="A second checker compares Composio’s tools with each vendor’s own published API spec. These are the findings confirmed by hand. Hover the feed to pause it.">
        <DriftFeed />
      </Band>

      <Band id="upstream" title="Fixing it at the source" body="The fixer patches tools as they load. The lasting fix is a few changes inside Composio. This is where each broken tool would be fixed for good.">
        <Upstream />
      </Band>

      <Band id="proof" title="How we know it’s right" body="Every number on this page is backed by a check that can fail. These are the ones that matter most.">
        <Proof />
      </Band>

      <footer className="overflow-hidden">
        <div className={`${W} ${P} pt-10 pb-6 flex flex-wrap items-center justify-between gap-x-8 gap-y-3 text-[13px] text-muted`}>
          <span className="flex items-center text-ink text-[15px] font-semibold tracking-tight">
            <span className="font-mono text-[13px] font-normal text-bad mr-1.5 tracking-[-0.12em]" aria-hidden>=^.^=</span>schemeow
          </span>
          <span className="flex flex-wrap gap-x-6 gap-y-2">
            <Link href="/dashboard" className="hover:text-ink">Dashboard</Link>
            <a href="https://github.com/Jeremyliu-621/schemeow" className="hover:text-ink">GitHub</a>
            <span>Built by Jeremy Liu</span>
            <span>Independent, not affiliated with Composio</span>
            <span>Nothing was run against anyone’s account</span>
          </span>
        </div>
        <div className={`${W} relative`}>
          <FooterMark className="w-full h-[140px] sm:h-[220px] lg:h-[300px]" />
          <p className="hidden sm:block absolute right-6 sm:right-10 bottom-3 font-mono text-[11.5px] text-faint pointer-events-none">move your cursor over it to fix it</p>
        </div>
      </footer>
    </div>
  );
}
