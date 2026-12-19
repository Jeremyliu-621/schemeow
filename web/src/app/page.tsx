import { PROVIDERS, failingAnywhere, fmt, pct, results } from '@/lib/results';
import Toolkits from './Toolkits';

const W = 'w-full max-w-[1400px] mx-auto border-x border-line';
const done = PROVIDERS.filter((p) => results.providers[p.id]);
const anywhere = failingAnywhere(results);
const date = results.at ? new Date(results.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';

function Band({ id, children, className = '' }: { id?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className="w-full border-b border-line scroll-mt-[52px]">
      <div className={`${W} ${className}`}>{children}</div>
    </section>
  );
}

function SectionHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col lg:flex-row border-b border-line">
      <h2 className="lg:w-[65%] px-6 sm:px-10 py-8 text-[26px] lg:border-r border-line">{title}</h2>
      {children && <p className="lg:w-[35%] px-6 sm:px-10 pb-8 lg:py-8 text-[15px] leading-relaxed text-body lg:self-center">{children}</p>}
    </div>
  );
}

export default function Page() {
  return (
    <main className="pt-[52px]">
      <nav className="fixed top-0 w-full z-50 h-[52px] border-b border-line bg-bg">
        <div className={`${W} h-full flex items-center justify-between px-6 sm:px-10`}>
          <a href="#" className="text-[15px] font-medium tracking-tight">
            tool-conformance
          </a>
          <div className="hidden md:flex items-center gap-8 text-[14px] font-medium text-body">
            <a href="#providers" className="hover:text-ink">Providers</a>
            <a href="#causes" className="hover:text-ink">Causes</a>
            <a href="#toolkits" className="hover:text-ink">Toolkits</a>
            <a href="#method" className="hover:text-ink">Method</a>
          </div>
          <a href="#toolkits" className="text-[14px] font-medium px-4 py-1.5 rounded-[var(--radius)] bg-peach border border-ink">
            Check a toolkit
          </a>
        </div>
      </nav>

      <Band className="flex flex-col lg:flex-row">
        <div className="lg:w-[65%] px-6 sm:px-10 py-10 lg:py-14 border-b lg:border-b-0 lg:border-r border-line">
          <h1 className="text-[34px] sm:text-[44px] lg:text-[52px] font-normal max-w-[16ch]">
            {fmt(anywhere)} Composio tools fail before the model sees them
          </h1>
        </div>
        <div className="lg:w-[35%] px-6 sm:px-10 py-8 lg:py-14 flex flex-col justify-center gap-4">
          <p className="text-[15px] leading-relaxed text-body max-w-[42ch]">
            I loaded all {fmt(results.totalTools)} tools in Composio&apos;s catalog through Composio&apos;s own SDK and sent each one to{' '}
            {done.map((p) => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}. These are the tools that either crash the SDK or get refused by the provider&apos;s API.
          </p>
          <p className="text-[13px] text-muted">Catalog snapshot, {date}</p>
        </div>
      </Band>

      <Band id="providers" className="grid grid-cols-1 md:grid-cols-3">
        {PROVIDERS.map((p, i) => {
          const r = results.providers[p.id];
          return (
            <div key={p.id} className={`px-6 sm:px-10 py-8 ${i < 2 ? 'border-b md:border-b-0 md:border-r border-line' : ''}`}>
              <h3 className="text-[17px]">{p.name}</h3>
              <p className="font-mono text-[12px] text-muted mt-1">{p.adapter}</p>
              {r ? (
                <>
                  <p className="mt-6 text-[44px] font-light tracking-tight num leading-none">{fmt(r.failing)}</p>
                  <p className="mt-2 text-[14px] text-body num">
                    tools fail, {pct(r.failing, results.totalTools)} of the catalog, in {fmt(r.toolkits)} toolkits
                  </p>
                </>
              ) : (
                <p className="mt-6 text-[15px] text-muted">Run in progress. Numbers appear here when it finishes.</p>
              )}
            </div>
          );
        })}
      </Band>

      <Band id="causes">
        <SectionHead title="Why they fail">
          Most failures happen inside Composio&apos;s SDK, before any request leaves the machine. Those break every provider the same way. The rest are schemas or names one provider refuses.
        </SectionHead>
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead>
              <tr className="text-left text-muted border-b border-line">
                <th className="font-normal px-6 sm:px-10 py-3">Cause</th>
                <th className="font-normal px-4 py-3">Fix belongs in</th>
                {done.map((p) => (
                  <th key={p.id} className="font-normal px-4 py-3 text-right">{p.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {results.causes
                .filter((c) => done.some((p) => results.providers[p.id]!.byCause[c.id]))
                .map((c) => (
                  <tr key={c.id} className="border-b border-line align-top">
                    <td className="px-6 sm:px-10 py-5 max-w-[640px]">
                      <p className="text-ink font-medium">{c.title}</p>
                      <p className="text-body mt-1 leading-relaxed">{c.body}</p>
                    </td>
                    <td className="px-4 py-5 whitespace-nowrap">
                      <span className="inline-block px-2 py-0.5 text-[12px] rounded-[var(--radius)] border border-line-strong bg-bg-strong">
                        {c.where === 'SDK' ? 'Composio SDK' : c.where === 'Adapter' ? 'Provider adapter' : 'Catalog'}
                      </span>
                    </td>
                    {done.map((p) => {
                      const n = results.providers[p.id]!.byCause[c.id] ?? 0;
                      return (
                        <td key={p.id} className="px-4 py-5 text-right num">
                          {n ? fmt(n) : <span className="text-faint">0</span>}
                        </td>
                      );
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Band>

      <Band id="toolkits">
        <SectionHead title="By toolkit">Click a toolkit to see which of its tools fail and why.</SectionHead>
        <Toolkits />
      </Band>

      <Band id="method">
        <SectionHead title="How this was checked" />
        <div className="grid grid-cols-1 md:grid-cols-2">
          {[
            ['Through the SDK, not around it', 'Each tool goes through the same steps a developer’s code runs: the SDK’s schema conversion, then the provider package’s wrapTool. What gets checked is exactly what would be sent.'],
            ['Cheap validation calls', 'Anthropic: the free token-counting endpoint. OpenAI and Gemini: a completion capped at a few output tokens. All three reject a bad tool definition before generating anything.'],
            ['Batched, then narrowed down', 'Up to 64 tools per request. When a batch is refused it is split in half until the one bad tool is alone, so every failure is pinned to a single tool and error.'],
            ['Deduplicated', 'Identical converted schemas are checked once. Names are checked separately against each provider’s published rule, since batches use placeholder names.'],
          ].map(([t, b], i) => (
            <div key={t} className={`px-6 sm:px-10 py-8 border-line ${i % 2 === 0 ? 'md:border-r' : ''} ${i < 2 ? 'border-b' : 'border-b md:border-b-0'}`}>
              <h3 className="text-[17px]">{t}</h3>
              <p className="mt-2 text-[14px] leading-relaxed text-body max-w-[60ch]">{b}</p>
            </div>
          ))}
        </div>
      </Band>

      <footer className="w-full">
        <div className={`${W} px-6 sm:px-10 py-8 text-[13px] text-muted flex flex-wrap gap-x-8 gap-y-2`}>
          <span>Built by Jeremy Liu</span>
          <span>Not affiliated with Composio</span>
        </div>
      </footer>
    </main>
  );
}
