'use client';

// One real tool's trip, as a diagram that plays itself:
//   catalog card  ->  the checks (Composio's SDK, then each AI's rules)  ->  what the AI gets
// It fails as shipped, the fixer rewrites the schema (the text scrambles into the new version),
// the checks run again and pass. Every status, error and fix is from web/src/data/story.json,
// produced by the same library the CLI uses (node web/scripts/story.mjs).

import { useEffect, useRef, useState } from 'react';
import { Check, X, Package, Bot, Sparkles, Pause, Play, Wrench, ArrowRightLeft, RotateCw, FileJson } from 'lucide-react';
import specimens from '@/data/specimens.json';
import story from '@/data/story.json';
import { GLITCH, hash } from '@/lib/schemaText';

type Prov = 'openai' | 'anthropic' | 'gemini';
type Problem = { provider: string; kind: string; message: string };
type Fix = { kind: string; path: string; from: string; to: string; why: string; exact: boolean };
type Line = { text: string; mark?: 'bad' | 'good' };

const S = Object.fromEntries(specimens.map((s) => [s.slug, s]));
const R = story.specimens as Record<string, { before: { problems: Problem[] }; after: { problems: Problem[] }; fixes: Fix[]; declareAs: string }>;
const j = (v: unknown) => JSON.stringify(v);

type Case = {
  key: string;
  app: string;
  slug: string;
  appTools: string;
  before: Line[];
  after: Line[];
  error: string;
  errorWho: string;
  inputs: string;
  name: string;
};

const exaP = (S.EXA_CANCEL_WEBSET.before as { properties: { id: { pattern: string } } }).properties.id.pattern;
const exaF = (S.EXA_CANCEL_WEBSET.after as { properties: { id: { pattern: string } } }).properties.id.pattern;
const bamboo = S.BAMBOOHR_UPLOAD_EMPLOYEE_FILE as unknown as { before: { description?: string }; after: { description: string } };
const beatraSlug = 'BEATRA_MCP_BEATRA.ASSETS.UPLOAD';

const CASES: Case[] = [
  {
    key: 'EXA_CANCEL_WEBSET',
    app: 'Exa',
    slug: 'EXA_CANCEL_WEBSET',
    appTools: 'All 65 Exa tools come in one request, so one bad regex stops the whole app from loading.',
    before: [{ text: '"id": {' }, { text: '  "type": "string",' }, { text: `  "pattern": ${j(exaP)},`, mark: 'bad' }, { text: '  "minLength": 1' }, { text: '}' }],
    after: [{ text: '"id": {' }, { text: '  "type": "string",' }, { text: `  "pattern": ${j(exaF)},`, mark: 'good' }, { text: '  "minLength": 1' }, { text: '}' }],
    error: R.EXA_CANCEL_WEBSET.before.problems[0].message.replace("Composio's SDK throws before sending: ", 'InvalidPatternError: '),
    errorWho: 'Composio’s SDK throws before the AI sees anything',
    inputs: 'Exactly the same',
    name: 'Unchanged',
  },
  {
    key: 'BAMBOOHR_UPLOAD_EMPLOYEE_FILE',
    app: 'BambooHR',
    slug: 'BAMBOOHR_UPLOAD_EMPLOYEE_FILE',
    appTools: 'An AI refuses the whole request when one tool in it is invalid.',
    before: [
      { text: '{' },
      { text: '  "type": "object",' },
      { text: '  "anyOf": [{ "required": ["file"] }, { "required": ["rawContent"] }],', mark: 'bad' },
      { text: '  "required": ["employeeId", "category", "fileName"]' },
      { text: '}' },
    ],
    after: [
      { text: '{' },
      { text: '  "type": "object",' },
      { text: '  "required": ["employeeId", "category", "fileName"],' },
      { text: `  "description": "…${bamboo.after.description.slice(bamboo.after.description.indexOf('Provide at least'))}"`, mark: 'good' },
      { text: '}' },
    ],
    error: "Invalid schema for function 'BAMBOOHR_UPLOAD_EMPLOYEE_FILE': schema must have type 'object' and not have 'oneOf'/'anyOf'/'allOf'/'enum'/'const'/'not' at the top level.",
    errorWho: 'ChatGPT and Claude refuse the request',
    inputs: 'Rule moved into the description',
    name: 'Unchanged',
  },
  {
    key: beatraSlug,
    app: 'Beatra',
    slug: beatraSlug,
    appTools: 'Dots are not allowed in tool names, so the request is refused.',
    before: [{ text: '{' }, { text: '  "type": "function",' }, { text: `  "name": ${j(beatraSlug)},`, mark: 'bad' }, { text: '  "parameters": { … }' }, { text: '}' }],
    after: [{ text: '{' }, { text: '  "type": "function",' }, { text: `  "name": ${j(R[beatraSlug].declareAs)},`, mark: 'good' }, { text: '  "parameters": { … }' }, { text: '}' }],
    error: 'Tool names may only use letters, digits, _ and - (^[a-zA-Z0-9_-]{1,128}$). This one has dots.',
    errorWho: 'ChatGPT and Claude refuse the name',
    inputs: 'Exactly the same',
    name: `Sent as ${R[beatraSlug].declareAs}, calls map back`,
  },
];

const ROWS: { id: 'sdk' | Prov; label: string; icon: typeof Package }[] = [
  { id: 'sdk', label: 'Composio SDK', icon: Package },
  { id: 'openai', label: 'OpenAI', icon: Bot },
  { id: 'anthropic', label: 'Anthropic', icon: Sparkles },
  { id: 'gemini', label: 'Gemini', icon: Bot },
];

// A run, in ms. Phases are read off the clock so the diagram is just a function of time.
const T = { in: 900, check: 2600, out: 3400, fix: 4200, morph: 5600, recheck: 7400, accept: 8200, end: 12000 };

function rowState(c: Case, id: 'sdk' | Prov, phase: 'before' | 'after') {
  const probs = (phase === 'before' ? R[c.key].before.problems : R[c.key].after.problems) as Problem[];
  const sdk = probs.some((p) => p.kind === 'sdk_throws');
  if (id === 'sdk') return sdk ? { ok: false, text: 'Throws' } : { ok: true, text: 'Loads it' };
  if (sdk) return { ok: null, text: 'Never reached' };
  const p = probs.find((x) => x.provider === id);
  return p ? { ok: false, text: p.kind === 'name' ? 'Refuses the name' : 'Refuses the inputs' } : { ok: true, text: 'Accepts it' };
}

function scramble(s: string, p: number, seed: number) {
  // p 0..1: characters flip from glitch to the new text left to right
  const cut = Math.floor(p * (s.length + 8)) - 4;
  let out = '';
  for (let i = 0; i < s.length; i++) {
    if (i < cut || s[i] === ' ') out += s[i];
    else if (i < cut + 8) out += GLITCH[Math.floor(hash(i, seed) * GLITCH.length)];
    else out += s[i];
  }
  return out;
}

export default function ToolJourney() {
  const [ci, setCi] = useState(0);
  const [t, setT] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const clock = useRef({ start: 0, visible: false, pausedAt: 0 });

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    setStill(reduce);
    if (reduce) {
      setT(T.end);
      return;
    }
    const c = clock.current;
    c.start = performance.now();
    const io = new IntersectionObserver(([e]) => (c.visible = e.isIntersecting), { threshold: 0.25 });
    io.observe(box.current!);
    const id = setInterval(() => {
      if (!c.visible || c.pausedAt) return;
      const el = performance.now() - c.start;
      if (el > T.end) {
        c.start = performance.now();
        setCi((x) => (x + 1) % CASES.length);
        setT(0);
      } else setT(el);
    }, 50);
    return () => (clearInterval(id), io.disconnect());
  }, []);

  const pick = (n: number) => {
    setCi(n);
    clock.current.start = performance.now();
    if (clock.current.pausedAt) clock.current.pausedAt = clock.current.start;
    setT(still ? T.end : 0);
  };
  const toggle = () => {
    const c = clock.current;
    if (c.pausedAt) {
      c.start += performance.now() - c.pausedAt;
      c.pausedAt = 0;
      setPaused(false);
    } else {
      c.pausedAt = performance.now();
      setPaused(true);
    }
  };

  const c = CASES[ci];
  const fixes = R[c.key].fixes;
  const phase: 'before' | 'after' = t >= T.morph ? 'after' : 'before';
  const checking = t >= T.in && t < T.check ? 'before' : t >= T.morph && t < T.recheck ? 'after' : null;
  const checkStart = checking === 'before' ? T.in : T.morph;
  const checkLen = checking === 'before' ? T.check - T.in : T.recheck - T.morph;
  const rowsShown = checking ? Math.floor(((t - checkStart) / checkLen) * ROWS.length) : t >= T.check ? ROWS.length : 0;
  const failed = t >= T.out && t < T.accept;
  const fixing = t >= T.fix && t < T.recheck;
  const accepted = t >= T.accept;
  const morphP = t < T.fix ? 0 : t >= T.morph ? 1 : (t - T.fix) / (T.morph - T.fix);
  const lines = t >= T.fix ? c.after : c.before;
  const seed = Math.floor(t / 60);

  const lineL = t < T.in ? (t / T.in) * 100 : 100; // packet on the left wire
  const lineRState = accepted ? 'good' : failed ? 'bad' : 'idle';

  return (
    <div ref={box}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="inline-flex p-0.5 rounded-[var(--radius)] bg-panel border border-line" role="tablist" aria-label="Example tools">
          {CASES.map((x, n) => (
            <button
              key={x.key}
              role="tab"
              aria-selected={n === ci}
              onClick={() => pick(n)}
              className={`px-3 py-1 text-[13px] rounded-[var(--radius)] transition-colors ${n === ci ? 'bg-ink text-white' : 'text-body hover:text-ink'}`}
            >
              {x.app}
            </button>
          ))}
        </div>
        {!still && (
          <button onClick={toggle} aria-label={paused ? 'Play' : 'Pause'} className="w-8 h-8 rounded-full border border-line-strong bg-paper inline-flex items-center justify-center text-body hover:text-ink">
            {paused ? <Play size={13} /> : <Pause size={13} />}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_56px_340px_56px_minmax(0,1fr)] items-center">
        {/* the tool as it comes out of the catalog */}
        <Card title="Composio catalog" aside={c.app}>
          <p className="font-mono text-[12.5px] text-ink break-all">{c.slug}</p>
          <pre className="mt-3 rounded-[var(--radius)] border border-line bg-[#fbfbfa] py-1.5 font-mono text-[11.5px] leading-[1.7] overflow-hidden">
            {lines.map((l, n) => {
              const text = l.mark && t >= T.fix && t < T.morph ? scramble(l.text, morphP, seed + n) : l.text;
              const tone = l.mark === 'bad' ? (t >= T.check ? 'bg-bad-tint text-bad' : 'text-body') : l.mark === 'good' ? (t >= T.morph ? 'bg-good-tint text-good' : 'text-ink') : 'text-body';
              return (
                <div key={n} className={`px-2.5 whitespace-pre-wrap break-all transition-colors duration-300 ${tone}`}>
                  {text}
                </div>
              );
            })}
          </pre>
          <p className="mt-3 text-[12.5px] text-muted leading-relaxed">{c.appTools}</p>
        </Card>

        <Wire progress={lineL} tone={t >= T.in ? (phase === 'after' ? 'good' : 'ink') : 'ink'} />

        {/* the checks, and the fixer in the middle of them */}
        <div className="relative">
          <div aria-hidden className={`absolute -inset-y-8 inset-x-0 lg:-inset-x-8 rounded-[40px] blur-2xl transition-colors duration-700 ${fixing ? 'bg-[radial-gradient(closest-side,#f7d4d0,transparent)]' : accepted ? 'bg-[radial-gradient(closest-side,#dcebdf,transparent)]' : failed ? 'bg-[radial-gradient(closest-side,#fbe1dd,transparent)]' : 'bg-[radial-gradient(closest-side,#efedf6,transparent)]'}`} />
          <div className="relative rounded-[14px] border border-line-strong bg-paper/80 backdrop-blur p-1.5 shadow-[0_20px_50px_-28px_rgba(40,30,20,0.4)]">
            <p className="px-3 pt-2 pb-1.5 label">Checks</p>
            {ROWS.map((r, n) => {
              const shown = n < rowsShown;
              const running = checking && n === rowsShown;
              const st = rowState(c, r.id, phase);
              const Icon = r.icon;
              return (
                <div key={r.id} className={`mb-1 last:mb-0 flex items-center gap-2.5 px-3 h-10 rounded-[9px] border transition-colors duration-300 ${shown && st.ok === false ? 'border-bad-line bg-bad-tint/60' : shown && st.ok ? 'border-good-line bg-good-tint/50' : 'border-line bg-paper'}`}>
                  <Icon size={15} strokeWidth={1.6} className="text-muted shrink-0" />
                  <span className="font-mono text-[11.5px] tracking-[0.08em] uppercase text-muted">{r.label}</span>
                  <span className={`ml-auto text-[12.5px] flex items-center gap-1.5 ${!shown ? 'text-faint' : st.ok === false ? 'text-bad' : st.ok ? 'text-good' : 'text-faint'}`}>
                    {running ? <span className="font-mono">checking…</span> : shown ? (
                      <>
                        {st.ok === false ? <X size={13} /> : st.ok ? <Check size={13} /> : null}
                        {st.text}
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                </div>
              );
            })}

            <div className="my-2.5 flex justify-center">
              <div className={`px-5 py-2 rounded-full border bg-paper text-[15px] font-medium tracking-tight flex items-center gap-2 transition-all duration-500 shadow-[0_6px_20px_-8px_rgba(0,0,0,0.25)] ${fixing ? 'border-ink scale-[1.04]' : 'border-line-strong'}`}>
                <Wrench size={15} className={fixing ? 'text-ink' : 'text-muted'} />
                {fixing ? 'Fixing…' : 'tool check'}
              </div>
            </div>

            <p className="px-3 pt-1 pb-1.5 label">The fix</p>
            <FixRow on={t >= T.fix} icon={FileJson} label="Change" value={fixes.map((f) => f.kind.replace(/_/g, ' ')).join(', ')} />
            <FixRow on={t >= T.fix + 400} icon={ArrowRightLeft} label="Inputs" value={c.inputs} />
            <FixRow on={t >= T.fix + 800} icon={Package} label="Name" value={c.name} />
            <FixRow on={t >= T.recheck} icon={RotateCw} label="Re-check" value="Passes for all three" good />
          </div>
        </div>

        <Wire progress={accepted ? 100 : failed ? 100 : 0} tone={lineRState === 'good' ? 'good' : lineRState === 'bad' ? 'bad' : 'ink'} />

        {/* what reaches the AI */}
        <Card title="What the AI gets" aside="ChatGPT">
          {accepted ? (
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-good"><Check size={15} /> Accepted, checked live</p>
              <div className="mt-3 rounded-[var(--radius)] border border-good-line bg-good-tint/50 px-3 py-2.5">
                <p className="text-[11px] text-muted">Tool available</p>
                <p className="font-mono text-[12.5px] text-ink break-all">{R[c.key].declareAs}</p>
              </div>
              <p className="mt-3 text-[12.5px] text-muted leading-relaxed">{fixes[0].exact ? 'It accepts exactly the inputs it did before.' : 'The model still reads the rule; the vendor still enforces it.'}</p>
            </div>
          ) : failed ? (
            <div>
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-bad"><X size={15} /> {c.errorWho}</p>
              <p className="mt-3 rounded-[var(--radius)] border border-bad-line bg-bad-tint/50 px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-bad break-words">{c.error}</p>
            </div>
          ) : (
            <div className="space-y-2" aria-hidden>
              <div className="h-3 w-2/3 rounded bg-panel" />
              <div className="h-3 w-1/2 rounded bg-panel" />
              <div className="h-14 rounded bg-panel/70 mt-3" />
              <p className="pt-1 text-[12.5px] text-faint">Waiting for the tool…</p>
            </div>
          )}
        </Card>
      </div>
      <p className="mt-6 text-[12.5px] text-muted">
        Statuses and errors are real: from running the checker on these tools. “Checked live” means the fixed tool was sent to OpenAI’s API and accepted.
      </p>
    </div>
  );
}

function Card({ title, aside, children }: { title: string; aside: string; children: React.ReactNode }) {
  return (
    <div className="rounded-[14px] border border-line-strong bg-paper overflow-hidden min-h-[300px] shadow-[0_1px_0_rgba(0,0,0,0.03)]">
      <div className="h-10 px-4 flex items-center justify-between border-b border-line bg-bg-subtle">
        <span className="flex items-center gap-2 text-[13px] font-medium">
          <span className="flex gap-1" aria-hidden>
            <span className="w-2 h-2 rounded-full bg-line-strong" />
            <span className="w-2 h-2 rounded-full bg-line-strong" />
            <span className="w-2 h-2 rounded-full bg-line-strong" />
          </span>
          {title}
        </span>
        <span className="text-[12px] text-muted">{aside}</span>
      </div>
      <div className="p-4">{children}</div>
    </div>
  );
}

function FixRow({ on, icon: Icon, label, value, good }: { on: boolean; icon: typeof Package; label: string; value: string; good?: boolean }) {
  return (
    <div className={`mb-1 last:mb-0 flex items-center gap-2.5 px-3 min-h-10 py-2 rounded-[9px] border transition-all duration-500 ${on ? (good ? 'border-good-line bg-good-tint/50' : 'border-line bg-paper') : 'border-line bg-paper'}`}>
      <Icon size={15} strokeWidth={1.6} className="text-muted shrink-0" />
      <span className="font-mono text-[11.5px] tracking-[0.08em] uppercase text-muted shrink-0">{label}</span>
      <span className={`ml-auto text-right text-[12.5px] transition-opacity duration-500 ${on ? 'opacity-100' : 'opacity-0'} ${good ? 'text-good' : 'text-ink'}`}>{value}</span>
    </div>
  );
}

function Wire({ progress, tone }: { progress: number; tone: 'ink' | 'good' | 'bad' }) {
  const color = tone === 'good' ? 'var(--good)' : tone === 'bad' ? 'var(--bad)' : 'var(--text-faint)';
  return (
    <div aria-hidden className="relative h-10 lg:h-px w-px lg:w-full mx-auto bg-line-strong">
      <div
        className="absolute left-0 top-0 lg:h-px h-full transition-[width,height] duration-300"
        style={{ width: progress + '%', background: color }}
      />
      {progress > 0 && progress < 100 && (
        <span className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-2 rounded-full" style={{ left: progress + '%', background: color }} />
      )}
    </div>
  );
}
