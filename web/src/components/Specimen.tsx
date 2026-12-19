'use client';

// The landing hero: one real broken tool from the catalog, as Composio ships it and after the
// fixer. Excerpts are cut from src/data/specimens.json (built by scripts/specimens.mjs), so the
// strings shown are the catalog's own.

import { useState } from 'react';
import { Check, X } from 'lucide-react';
import specimens from '@/data/specimens.json';

type Line = { text: string; mark?: 'bad' | 'good' };
type Case = {
  key: string;
  app: string;
  tool: string;
  reason: string;
  who: string;
  short: string;
  error: string;
  fixed: string;
  before: Line[];
  after: Line[];
};

const S = Object.fromEntries(specimens.map((s) => [s.slug, s]));
const j = (v: unknown) => JSON.stringify(v);
const exa = S.EXA_CANCEL_WEBSET;
const bamboo = S.BAMBOOHR_UPLOAD_EMPLOYEE_FILE;
const beatra = S['BEATRA_MCP_BEATRA.ASSETS.UPLOAD'];
const exaId = (exa.before as { properties: { id: { pattern: string } } }).properties.id;
const exaFixed = (exa.after as { properties: { id: { pattern: string } } }).properties.id;

const CASES: Case[] = [
  {
    key: 'exa',
    app: 'Exa',
    tool: exa.slug,
    reason: 'A regex Composio’s SDK refuses',
    who: 'Composio SDK',
    short: 'Composio’s SDK throws while loading it, so all 65 Exa tools fail to load.',
    error: `InvalidPatternError: Invalid pattern regular expression ${j(exaId.pattern)} at …: native fallback requires maxLength at most 1000`,
    fixed: 'Same rule, rewritten without the part the SDK can’t run. It accepts exactly the same IDs. All 65 Exa tools load again.',
    before: [
      { text: '"id": {' },
      { text: '  "type": "string",' },
      { text: `  "pattern": ${j(exaId.pattern)},`, mark: 'bad' },
      { text: '  "minLength": 1,' },
      { text: '  "description": "ID or externalId of the Webset to cancel."' },
      { text: '}' },
    ],
    after: [
      { text: '"id": {' },
      { text: '  "type": "string",' },
      { text: `  "pattern": ${j(exaFixed.pattern)},`, mark: 'good' },
      { text: '  "minLength": 1,' },
      { text: '  "description": "ID or externalId of the Webset to cancel."' },
      { text: '}' },
    ],
  },
  {
    key: 'bamboohr',
    app: 'BambooHR',
    tool: bamboo.slug,
    reason: '“Either this or that” inputs the AI refuses',
    who: 'ChatGPT',
    short: 'ChatGPT refuses it: “anyOf” isn’t allowed at the top level.',
    error: `Invalid schema for function '${bamboo.slug}': schema must have type 'object' and not have 'oneOf'/'anyOf'/'allOf'/'enum'/'const'/'not' at the top level.`,
    fixed: 'The “file or rawContent” rule moves into the description. The model still reads it, and BambooHR still enforces it.',
    before: [
      { text: '{' },
      { text: '  "type": "object",' },
      { text: '  "anyOf": [', mark: 'bad' },
      { text: '    { "required": ["file"] },', mark: 'bad' },
      { text: '    { "required": ["rawContent"] }', mark: 'bad' },
      { text: '  ],', mark: 'bad' },
      { text: '  "required": ["employeeId", "category", "fileName"],' },
      { text: '  "properties": { … },' },
      { text: `  "description": ${j((bamboo.before as { description: string }).description)}` },
      { text: '}' },
    ],
    after: [
      { text: '{' },
      { text: '  "type": "object",' },
      { text: '  "required": ["employeeId", "category", "fileName"],' },
      { text: '  "properties": { … },' },
      { text: `  "description": ${j((bamboo.after as { description: string }).description)}`, mark: 'good' },
      { text: '}' },
    ],
  },
  {
    key: 'beatra',
    app: 'Beatra',
    tool: beatra.slug,
    reason: 'A tool name the AI refuses',
    who: 'ChatGPT and Claude',
    short: 'ChatGPT and Claude refuse it: tool names can’t contain dots.',
    error: "Tool names may only use letters, digits, _ and - (^[a-zA-Z0-9_-]{1,128}$). This one has dots.",
    fixed: 'Dots aren’t allowed in tool names, so the tool is sent under a safe name. Its inputs don’t change.',
    before: [
      { text: '{' },
      { text: '  "type": "function",' },
      { text: `  "name": ${j(beatra.slug)},`, mark: 'bad' },
      { text: `  "parameters": { ${Object.keys((beatra.before as { properties: object }).properties).map((k) => j(k)).join(', ')} }` },
      { text: '}' },
    ],
    after: [
      { text: '{' },
      { text: '  "type": "function",' },
      { text: `  "name": ${j(beatra.name)},`, mark: 'good' },
      { text: `  "parameters": { ${Object.keys((beatra.before as { properties: object }).properties).map((k) => j(k)).join(', ')} }` },
      { text: '}' },
    ],
  },
];

function CodePane({ title, lines, tone, caption, detail }: { title: string; lines: Line[]; tone: 'bad' | 'good'; caption: string; detail?: string }) {
  const Icon = tone === 'bad' ? X : Check;
  return (
    <figure className="min-w-0 flex flex-col">
      <figcaption className="text-[13px] text-muted mb-3">{title}</figcaption>
      <pre className="flex-1 rounded-[var(--radius)] border border-line bg-paper py-3 font-mono text-[12.5px] leading-[1.75] overflow-x-auto">
        {lines.map((l, n) => (
          <div key={n} className={`px-4 whitespace-pre-wrap break-all ${l.mark === 'bad' ? 'bg-bad-tint text-bad' : l.mark === 'good' ? 'bg-good-tint text-good' : 'text-body'}`}>
            {l.text}
          </div>
        ))}
      </pre>
      <p className={`mt-4 flex gap-2 text-[14px] leading-relaxed ${tone === 'bad' ? 'text-bad' : 'text-good'}`} title={detail}>
        <Icon size={16} className="shrink-0 mt-[3px]" aria-hidden />
        <span>{caption}</span>
      </p>
    </figure>
  );
}

export default function Specimen() {
  const [i, setI] = useState(0);
  const c = CASES[i];

  return (
    <div className="rounded-[6px] bg-bg-subtle border border-line px-5 sm:px-10 pt-6 pb-10">
      <div className="flex justify-center">
        <div className="inline-flex p-1 rounded-[var(--radius)] bg-bg-strong" role="tablist" aria-label="Example tools">
          {CASES.map((x, n) => (
            <button
              key={x.key}
              role="tab"
              aria-selected={n === i}
              onClick={() => setI(n)}
              className={`px-5 py-1.5 text-[14px] rounded-[var(--radius)] transition-colors ${n === i ? 'bg-paper text-ink shadow-[0_1px_2px_rgba(0,0,0,0.06)]' : 'text-muted hover:text-ink'}`}
            >
              {x.app}
            </button>
          ))}
        </div>
      </div>
      <p className="mt-8 text-center font-mono text-[13px] text-body">{c.tool}</p>
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-10">
        <CodePane title="As Composio ships it" lines={c.before} tone="bad" caption={c.short} detail={c.error} />
        <CodePane title="After the fix" lines={c.after} tone="good" caption={`Accepted by ChatGPT, checked live. ${c.fixed}`} />
      </div>
    </div>
  );
}
