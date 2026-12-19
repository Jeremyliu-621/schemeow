'use client';

// "Use it": four ways in, each with a panel that plays back real output.
//   In your app   the one-line modifier, and what composio.tools.get does with and without it
//   In CI         the CLI's real output for Exa, typed out, ending in a failing exit code
//   For agents    an agent calling the MCP server; tool results are the real ones for Exa
//   Drift         a real finding: GitHub's spec vs Composio's tool, and the JSON Patch that fixes it

import { useEffect, useRef, useState } from 'react';
import story from '@/data/story.json';
import { drift } from '@/lib/drift';

type Key = 'app' | 'ci' | 'agent' | 'drift';
const ITEMS: { key: Key; title: string; body: string; ms: number }[] = [
  { key: 'app', title: 'In your app', body: 'Pass the fixer when you load tools. Broken ones are repaired on the way in; the rest pass through untouched.', ms: 9000 },
  { key: 'ci', title: 'In CI', body: 'Check every tool your app uses before a deploy. A broken tool fails the build, with the exact reason.', ms: 10000 },
  { key: 'agent', title: 'For agents', body: 'An MCP server, so an agent can check its own tools, get fixed versions, and carry on.', ms: 12000 },
  { key: 'drift', title: 'Against the vendor’s API', body: 'Compares tools with the vendor’s own API spec and hands back a patch for each place they disagree.', ms: 10000 },
];

export default function UseExplorer() {
  const [k, setK] = useState(0);
  const [t, setT] = useState(0);
  const [auto, setAuto] = useState(true);
  const [still, setStill] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const c = useRef({ start: 0, visible: false });

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setStill(reduce);
    if (reduce) return setT(1e9);
    c.current.start = performance.now();
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !c.current.visible) c.current.start = performance.now() - 0;
      c.current.visible = e.isIntersecting;
    }, { threshold: 0.3 });
    io.observe(box.current!);
    const id = setInterval(() => {
      if (!c.current.visible) return;
      setT(performance.now() - c.current.start);
    }, 40);
    return () => (clearInterval(id), io.disconnect());
  }, []);

  useEffect(() => {
    if (!auto || still) return;
    if (t > ITEMS[k].ms + 2500) {
      setK((x) => (x + 1) % ITEMS.length);
      c.current.start = performance.now();
      setT(0);
    }
  }, [t, k, auto, still]);

  const pick = (n: number) => {
    setK(n);
    setAuto(false);
    c.current.start = performance.now();
    setT(still ? 1e9 : 0);
  };

  const item = ITEMS[k];
  return (
    <div ref={box} className="grid grid-cols-1 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] gap-8 lg:gap-12">
      <ol className="border-t border-line">
        {ITEMS.map((x, n) => {
          const on = n === k;
          const p = Math.min(1, t / (x.ms + 2500));
          return (
            <li key={x.key} className="relative border-b border-line">
              <button onClick={() => pick(n)} aria-expanded={on} className="w-full text-left py-4 group">
                <span className={`text-[15px] font-medium ${on ? 'text-ink' : 'text-muted group-hover:text-ink'}`}>{x.title}</span>
                {on && <p className="mt-2 text-[14px] text-body leading-relaxed max-w-[44ch]">{x.body}</p>}
              </button>
              {on && auto && !still && <span aria-hidden className="absolute left-0 -bottom-px h-px bg-ink" style={{ width: p * 100 + '%' }} />}
            </li>
          );
        })}
      </ol>
      <div className="stage rounded-[20px] border border-line p-4 sm:p-8">
      <div className="rounded-[14px] border border-line-strong bg-bg-subtle overflow-hidden h-[480px] flex flex-col shadow-[0_24px_60px_-30px_rgba(60,40,30,0.35)]" aria-live="polite">
        {item.key === 'app' && <AppPanel t={t} />}
        {item.key === 'ci' && <CiPanel t={t} />}
        {item.key === 'agent' && <AgentPanel t={t} />}
        {item.key === 'drift' && <DriftPanel t={t} />}
      </div>
      </div>
    </div>
  );
}

function Chrome({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <div className="h-10 px-4 flex items-center gap-3 border-b border-line bg-paper shrink-0">
        <span className="flex gap-1.5" aria-hidden>
          <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
          <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
          <span className="w-2.5 h-2.5 rounded-full bg-line-strong" />
        </span>
        <span className="text-[12px] text-muted">{title}</span>
      </div>
      <div className="flex-1 p-5 overflow-hidden">{children}</div>
    </>
  );
}

const typed = (s: string, t: number, from: number, cps = 45) => s.slice(0, Math.max(0, Math.floor(((t - from) / 1000) * cps)));

function AppPanel({ t }: { t: number }) {
  const code = `import { healSchema } from 'tool-conformance/modifier'\n\nconst tools = await composio.tools.get(userId, { toolkits: ['exa'] }, { modifySchema: healSchema })`;
  const shown = typed(code, t, 300, 60);
  const done = shown.length === code.length;
  return (
    <Chrome title="app.ts">
      <pre className="font-mono text-[12.5px] leading-[1.8] whitespace-pre-wrap break-all text-body">
        {shown.split(/(healSchema)/).map((p, i) => (p === 'healSchema' ? <span key={i} className="bg-peach text-ink rounded-[2px] px-0.5">{p}</span> : p))}
        {!done && <span className="inline-block w-[7px] h-[14px] -mb-[2px] bg-ink animate-pulse" />}
      </pre>
      <div className={`mt-6 space-y-2.5 transition-opacity duration-500 ${done ? 'opacity-100' : 'opacity-0'}`}>
        <Result tone="bad" on={t > 4400} label="Without it" text={`InvalidPatternError at properties.id. No Exa tools load, all ${story.mcp.checked} of them.`} />
        <Result tone="good" on={t > 5600} label="With it" text={`${story.mcp.checked} tools load. ${story.mcp.healed} were fixed on the way in; the other ${story.mcp.checked - story.mcp.broken} pass through untouched.`} />
      </div>
    </Chrome>
  );
}

function Result({ tone, on, label, text }: { tone: 'bad' | 'good'; on: boolean; label: string; text: string }) {
  return (
    <div className={`rounded-[var(--radius)] border px-3.5 py-2.5 text-[13px] transition-all duration-500 ${on ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'} ${tone === 'bad' ? 'border-bad-line bg-bad-tint/60' : 'border-good-line bg-good-tint/60'}`}>
      <span className={`font-medium ${tone === 'bad' ? 'text-bad' : 'text-good'}`}>{label}:</span> <span className="text-body">{text}</span>
    </div>
  );
}

const CI: [string, string][] = [
  ['✗ EXA_CANCEL_WEBSET', 'text-bad'],
  ['    openai    Composio\'s SDK throws before sending: Invalid pattern regular expression "^(?!\\\\.{1,2}$)[A-Za-z0-9._:-]+$" at properties.id: native fallback requires maxLength at most 1000', 'text-faint'],
  ['✗ EXA_CANCEL_WEBSET_ENRICHMENT', 'text-bad'],
  ['✗ EXA_CANCEL_WEBSET_SEARCH', 'text-bad'],
  ['✗ EXA_CREATE_WEBSET_ENRICHMENT', 'text-bad'],
  ['✗ EXA_CREATE_WEBSET_SEARCH', 'text-bad'],
  ['✗ EXA_DELETE_WEBSET', 'text-bad'],
  ['  … 9 more', 'text-faint'],
  ['', ''],
  ['65 tools checked against openai, anthropic, gemini: 15 broken  (run: tool-conformance heal exa)', 'text-ink font-medium'],
];

function CiPanel({ t }: { t: number }) {
  const cmd = '$ npx github:Jeremyliu-621/tool-conformance check exa';
  const shown = typed(cmd, t, 200, 40);
  const start = 200 + (cmd.length / 40) * 1000 + 500;
  const lines = Math.max(0, Math.floor((t - start) / 260));
  const exit = lines > CI.length + 1;
  return (
    <div className="flex-1 flex flex-col bg-[#161412]">
      <div className="h-10 px-4 flex items-center gap-3 border-b border-white/10 shrink-0">
        <span className="flex gap-1.5" aria-hidden>
          <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
          <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
        </span>
        <span className="text-[12px] text-white/50">ci / check tools</span>
      </div>
      <pre className="flex-1 p-5 font-mono text-[12px] leading-[1.8] text-white/80 whitespace-pre-wrap break-all">
        <div className="text-white">{shown}</div>
        {CI.slice(0, lines).map(([s, cls], i) => (
          <div key={i} className={cls.replace('text-bad', 'text-[#f08a7d]').replace('text-faint', 'text-white/35').replace('text-ink', 'text-white')}>{s || ' '}</div>
        ))}
        {exit && <div className="mt-3 inline-block px-2 py-0.5 rounded-[2px] bg-[#f08a7d]/15 text-[#f08a7d]">Process exited with code 1: build failed</div>}
      </pre>
    </div>
  );
}

function AgentPanel({ t }: { t: number }) {
  const m = story.mcp;
  const steps = [
    { at: 300, el: <Bubble who="user">Can my agent use the Exa tools with GPT?</Bubble> },
    { at: 1500, el: <Call name="check_tools" args={{ toolkit: 'exa' }} /> },
    { at: 2600, el: <Res data={{ checked: m.checked, broken: m.broken, next: 'call heal_tools with the same arguments to get fixed definitions' }} /> },
    { at: 4400, el: <Call name="heal_tools" args={{ toolkit: 'exa', includeDefinitions: false }} /> },
    { at: 5500, el: <Res data={{ broken: m.broken, healed: m.healed }} /> },
    { at: 7000, el: <Bubble who="agent">{`${m.broken} of the ${m.checked} Exa tools crash Composio’s SDK as shipped. All ${m.healed} have fixed versions, so I’ll load those and carry on.`}</Bubble> },
  ];
  return (
    <Chrome title="Agent session · MCP server: tool-conformance">
      <div className="space-y-2.5">
        {steps.map((s, i) => (
          <div key={i} className={`transition-all duration-500 ${t >= s.at ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1 h-0 overflow-hidden'}`}>
            {s.el}
          </div>
        ))}
      </div>
      <p className="mt-4 text-[11.5px] text-faint">The conversation is an example. The tool calls and results are the real ones for Exa.</p>
    </Chrome>
  );
}

function Bubble({ who, children }: { who: 'user' | 'agent'; children: React.ReactNode }) {
  return (
    <div className={`flex ${who === 'user' ? 'justify-end' : ''}`}>
      <p className={`max-w-[80%] px-3.5 py-2 text-[13px] leading-relaxed rounded-[12px] ${who === 'user' ? 'bg-panel text-ink' : 'bg-paper border border-line text-body'}`}>{children}</p>
    </div>
  );
}
function Call({ name, args }: { name: string; args: object }) {
  return (
    <p className="font-mono text-[11.5px] text-muted">
      <span className="px-1.5 py-0.5 rounded-[2px] bg-peach text-ink mr-2">{name}</span>
      {JSON.stringify(args)}
    </p>
  );
}
function Res({ data }: { data: object }) {
  return <pre className="font-mono text-[11.5px] leading-[1.6] text-body bg-paper border border-line rounded-[var(--radius)] px-3 py-2 whitespace-pre-wrap break-words">{JSON.stringify(data, null, 1)}</pre>;
}

function DriftPanel({ t }: { t: number }) {
  const f = story.drift!.findings[0] as { tool: string; param: string; tool_value: string[]; vendor_value: string[]; endpoint: string; docs: string; fix: object[] };
  const on = (ms: number) => (t >= ms ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1');
  return (
    <Chrome title={`${f.tool} vs GitHub’s REST API spec`}>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className={`transition-all duration-500 ${on(300)}`}>
          <p className="label mb-2">Composio’s tool</p>
          <pre className="font-mono text-[12px] leading-[1.75] rounded-[var(--radius)] border border-line bg-paper px-3 py-2">
            <div className="text-body">{`"${f.param}": {`}</div>
            <div className={`transition-colors duration-500 ${t > 2200 ? 'bg-bad-tint text-bad' : 'text-body'}`}>{`  "enum": ${JSON.stringify(f.tool_value)}`}</div>
            <div className="text-body">{'}'}</div>
          </pre>
        </div>
        <div className={`transition-all duration-500 ${on(1100)}`}>
          <p className="label mb-2">{f.endpoint}</p>
          <pre className="font-mono text-[12px] leading-[1.75] rounded-[var(--radius)] border border-line bg-paper px-3 py-2">
            <div className="text-body">{`"${f.param}": {`}</div>
            <div className={`transition-colors duration-500 ${t > 2200 ? 'bg-good-tint text-good' : 'text-body'}`}>{`  "enum": ${JSON.stringify(f.vendor_value)}`}</div>
            <div className="text-body">{'}'}</div>
          </pre>
        </div>
      </div>
      <p className={`mt-4 text-[13px] text-body transition-all duration-500 ${on(2800)}`}>
        The tool offers <span className="font-mono text-bad">“{f.tool_value[0]}”</span>, a value GitHub doesn’t have. Only <span className="font-mono text-good">“{f.vendor_value[0]}”</span> exists.
      </p>
      <div className={`mt-4 transition-all duration-500 ${on(4200)}`}>
        <p className="label mb-2">The patch</p>
        <pre className="font-mono text-[12px] leading-[1.6] rounded-[var(--radius)] border border-good-line bg-good-tint/50 px-3 py-2 whitespace-pre-wrap break-all text-ink">{JSON.stringify(f.fix)}</pre>
      </div>
      <p className={`mt-4 text-[12.5px] text-muted transition-all duration-500 ${on(5200)}`}>
        One of {drift.totals.findings} findings across {drift.totals.toolkits} apps.{' '}
        <a href={f.docs} className="underline underline-offset-4 hover:text-ink">GitHub’s docs</a>
      </p>
    </Chrome>
  );
}
