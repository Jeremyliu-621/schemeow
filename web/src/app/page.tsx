import { BUCKETS, PROVIDERS, checkedProviders, failingAnywhere, fmt, results, type Bucket } from '@/lib/results';
import Toolkits from './Toolkits';

const W = 'w-full max-w-[1400px] mx-auto border-x border-line';
const total = results.totalTools;
const date = results.at ? new Date(results.at).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) : '';
const oneIn = Math.round(total / Math.max(1, failingAnywhere));
const sdkCounts = checkedProviders.map((p) => results.providers[p.id]!.buckets.sdk);
const sdkLow = Math.min(...sdkCounts);
const maxFailing = Math.max(...checkedProviders.map((p) => results.providers[p.id]!.failing));
const color = (b: Bucket) => BUCKETS.find((x) => x.id === b)!.color;

function Band({ id, children, className = '' }: { id?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className="w-full border-b border-line scroll-mt-[52px]">
      <div className={`${W} ${className}`}>{children}</div>
    </section>
  );
}

function Head({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col lg:flex-row border-b border-line">
      <h2 className="lg:w-[65%] px-6 sm:px-10 pt-10 pb-4 lg:py-10 text-[28px] lg:border-r border-line">{title}</h2>
      <div className="lg:w-[35%] px-6 sm:px-10 pb-10 lg:py-10 text-[15px] leading-relaxed text-body flex items-center">{children}</div>
    </div>
  );
}

export default function Page() {
  return (
    <main className="pt-[52px]">
      <nav className="fixed top-0 w-full z-50 h-[52px] border-b border-line bg-bg">
        <div className={`${W} h-full flex items-center justify-between px-6 sm:px-10`}>
          <a href="#" className="text-[15px] font-medium tracking-tight">
            Composio tool check
          </a>
          <div className="hidden md:flex items-center gap-8 text-[14px] font-medium text-body">
            <a href="#flow" className="hover:text-ink">Where they break</a>
            <a href="#reasons" className="hover:text-ink">Why</a>
            <a href="#toolkits" className="hover:text-ink">Look up an app</a>
          </div>
          <a href="#toolkits" className="text-[14px] font-medium px-4 py-1.5 rounded-[var(--radius)] bg-peach border border-ink">
            Check an app
          </a>
        </div>
      </nav>

      {/* Hero: the claim in plain words. */}
      <Band className="flex flex-col lg:flex-row">
        <div className="lg:w-[65%] px-6 sm:px-10 py-12 lg:py-16 border-b lg:border-b-0 lg:border-r border-line">
          <h1 className="text-[36px] sm:text-[46px] lg:text-[56px] font-normal max-w-[18ch]">
            About 1 in {oneIn} Composio tools can&apos;t be used by an AI
          </h1>
        </div>
        <div className="lg:w-[35%] px-6 sm:px-10 py-10 lg:py-16 flex flex-col justify-center gap-4 text-[15px] leading-relaxed text-body">
          <p>
            Composio gives AI agents ready-made tools: send a Gmail, open a GitHub issue, create a Procore project. There are {fmt(total)} of them across{' '}
            {fmt(results.totalToolkits)} apps.
          </p>
          <p>
            I loaded every one the way a developer would, and handed it to {checkedProviders.map((p) => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}. {fmt(failingAnywhere)} never
            made it. Gmail, GitHub, Slack, HubSpot and Notion are fine; the breakage is in apps like Procore, SAP and Exa.
          </p>
          <p className="text-[13px] text-muted">Checked {date}</p>
        </div>
      </Band>

      {/* The flow: where tools drop out, in order. */}
      <Band id="flow">
        <Head title="Where tools drop out">A tool has to survive two steps before an AI can use it. Most failures happen at the first one, inside Composio&apos;s own code.</Head>
        <ol className="grid grid-cols-1 md:grid-cols-3">
          <Step n={1} title="Composio’s catalog" last={false}>
            <Big>{fmt(total)}</Big>
            <p className="text-body">tools, each with a name and a description of its inputs.</p>
          </Step>
          <Step n={2} title="Composio’s SDK prepares them" last={false}>
            <Big color={color('sdk')}>−{fmt(sdkLow)}</Big>
            <p className="text-body">
              crash here, before anything is sent. Worse, one bad tool makes the SDK refuse the <em>whole app</em>: you can&apos;t load any of Exa&apos;s tools, not even the good ones.
            </p>
          </Step>
          <Step n={3} title="The AI checks each tool" last>
            <ul className="space-y-3 mt-1">
              {PROVIDERS.map((p) => {
                const r = results.providers[p.id];
                const refused = r ? r.buckets.shape + r.buckets.name : null;
                return (
                  <li key={p.id} className="flex items-baseline justify-between gap-4 border-b border-line pb-2">
                    <span className="text-ink">{p.name}</span>
                    {r ? (
                      <span className="num text-[22px] font-light" style={{ color: color('shape') }}>
                        −{fmt(refused!)}
                      </span>
                    ) : (
                      <span className="text-[13px] text-muted">checking…</span>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="text-body mt-3">more are refused by the AI company&apos;s API.</p>
          </Step>
        </ol>

        {/* Per-AI totals as bars, one row each. */}
        <div className="border-t border-line px-6 sm:px-10 py-10">
          <h3 className="text-[17px] mb-6">Unusable tools, per AI</h3>
          <div className="space-y-5">
            {PROVIDERS.map((p) => {
              const r = results.providers[p.id];
              return (
                <div key={p.id} className="grid grid-cols-[88px_1fr] sm:grid-cols-[120px_1fr_150px] items-center gap-x-4 gap-y-1">
                  <span className="text-[15px]">{p.name}</span>
                  {r ? (
                    <>
                      <div className="h-7 flex rounded-[var(--radius)] overflow-hidden bg-bg-strong" role="img" aria-label={`${p.name}: ${fmt(r.failing)} unusable tools`}>
                        {BUCKETS.map((b) =>
                          r.buckets[b.id] ? (
                            <div key={b.id} style={{ width: `${(r.buckets[b.id] / maxFailing) * 100}%`, background: b.color }} title={`${b.short}: ${fmt(r.buckets[b.id])}`} />
                          ) : null,
                        )}
                      </div>
                      <span className="col-start-2 sm:col-start-3 text-[14px] text-body num">
                        <b className="font-medium text-ink">{fmt(r.failing)}</b> tools, {((r.failing / total) * 100).toFixed(1)}%
                      </span>
                    </>
                  ) : (
                    <span className="text-[14px] text-muted sm:col-span-2">Still being checked. This row fills in when the run finishes.</span>
                  )}
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2 mt-8 text-[13px] text-body">
            {BUCKETS.map((b) => (
              <span key={b.id} className="inline-flex items-center gap-2">
                <span className="w-3 h-3 rounded-[2px]" style={{ background: b.color }} />
                {b.short}
              </span>
            ))}
          </div>
        </div>
      </Band>

      {/* The three reasons, each with a real example. */}
      <Band id="reasons">
        <Head title="Three reasons a tool breaks">Each one has a real tool from the catalog and the exact error a developer gets.</Head>
        <div className="grid grid-cols-1 lg:grid-cols-3">
          <Reason
            bucket="sdk"
            title="Composio’s SDK crashes while loading it"
            body="Some inputs come with a text rule (a regex) that the SDK won’t run because it could hang. Instead of skipping that one rule, the SDK throws, and the app’s whole tool list fails to load."
            example="EXA_CANCEL_WEBSET"
            error={'InvalidPatternError: … native fallback requires maxLength at most 1000'}
            fix="Composio: rewrite these rules in the catalog, or skip just the bad tool. Both SDKs, TypeScript and Python, do this."
          />
          <Reason
            bucket="shape"
            title="The AI rejects the tool’s inputs"
            body="Claude wants a tool’s inputs to be one plain list of fields. Some tools say “either these fields or those”, which Claude refuses. Composio’s Claude adapter sends them as is."
            example="BAMBOOHR_UPLOAD_EMPLOYEE_FILE"
            error="input_schema does not support oneOf, allOf, or anyOf at the top level"
            fix="Composio’s Claude adapter: merge the options into one list of fields before sending."
          />
          <Reason
            bucket="name"
            title="The AI rejects the tool’s name"
            body="Claude and ChatGPT don’t allow dots in a tool name; Gemini doesn’t allow a name that starts with a digit. A few apps have both."
            example="BEATRA_MCP_BEATRA.ASSETS.UPLOAD"
            error="tools.0.custom.name: String should match pattern '^[a-zA-Z0-9_-]{1,128}$'"
            fix="Composio’s adapters: rename the tool when sending, map it back when the AI calls it. A fix for Gemini is written."
          />
        </div>
      </Band>

      <Band id="toolkits">
        <Head title="Look up an app">Type an app’s name to see whether its tools work, and which ones don’t.</Head>
        <Toolkits />
      </Band>

      <Band>
        <div className="px-6 sm:px-10 py-10 max-w-[80ch] text-[14px] leading-relaxed text-body space-y-3">
          <h3 className="text-[17px] text-ink">How this was checked</h3>
          <p>
            Every tool went through Composio&apos;s SDK exactly as a developer&apos;s code would run it, then through the matching provider package (OpenAI, Anthropic, Google). The result was sent to
            each AI company&apos;s API in a request that checks the tools but generates almost nothing. Rejected batches were split in half until the one bad tool was found.
          </p>
          <p>Names were checked against each API&apos;s published naming rule. Nothing was run against anyone&apos;s account.</p>
        </div>
      </Band>

      <footer className="w-full">
        <div className={`${W} px-6 sm:px-10 py-8 text-[13px] text-muted flex flex-wrap gap-x-8 gap-y-2`}>
          <span>Built by Jeremy Liu</span>
          <span>Independent; not affiliated with Composio</span>
        </div>
      </footer>
    </main>
  );
}

function Big({ children, color }: { children: React.ReactNode; color?: string }) {
  return (
    <p className="text-[44px] font-light tracking-tight num leading-none mb-3" style={{ color }}>
      {children}
    </p>
  );
}

function Step({ n, title, last, children }: { n: number; title: string; last: boolean; children: React.ReactNode }) {
  return (
    <li className={`relative px-6 sm:px-10 py-10 text-[15px] leading-relaxed ${last ? '' : 'border-b md:border-b-0 md:border-r border-line'}`}>
      <div className="flex items-center gap-3 mb-6">
        <span className="w-6 h-6 rounded-full border border-ink flex items-center justify-center text-[12px] num">{n}</span>
        <h3 className="text-[17px]">{title}</h3>
      </div>
      {children}
      {!last && (
        <span aria-hidden className="hidden md:block absolute top-1/2 -right-[9px] w-4 h-4 rotate-45 bg-bg border-t border-r border-line z-10" />
      )}
    </li>
  );
}

function Reason({ bucket, title, body, example, error, fix }: { bucket: Bucket; title: string; body: string; example: string; error: string; fix: string }) {
  const b = BUCKETS.find((x) => x.id === bucket)!;
  const counts = checkedProviders.map((p) => `${p.name} ${fmt(results.providers[p.id]!.buckets[bucket])}`).join(', ');
  return (
    <div className="px-6 sm:px-10 py-10 border-b lg:border-b-0 lg:border-r last:border-r-0 border-line flex flex-col gap-4 text-[15px] leading-relaxed">
      <span className="h-1.5 w-12 rounded-full" style={{ background: b.color }} />
      <h3 className="text-[20px]">{title}</h3>
      <p className="text-body">{body}</p>
      <div className="rounded-[var(--radius)] border border-line p-4" style={{ background: b.tint }}>
        <p className="text-[13px] text-muted">Example tool</p>
        <p className="font-mono text-[13px] break-all">{example}</p>
        <p className="text-[13px] text-muted mt-3">What the developer sees</p>
        <p className="font-mono text-[12.5px] break-words">{error}</p>
      </div>
      <p className="text-[14px] text-body">
        <span className="text-ink">Who can fix it.</span> {fix}
      </p>
      <p className="text-[13px] text-muted mt-auto num">Tools affected: {counts}</p>
    </div>
  );
}
