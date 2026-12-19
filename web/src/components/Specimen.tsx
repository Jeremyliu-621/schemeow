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
    error: `InvalidPatternError: Invalid pattern regular expression ${j(exaId.pattern)} at properties.id: native fallback requires maxLength at most 1000`,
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

export default function Specimen() {
  const [i, setI] = useState(0);
  const [fixed, setFixed] = useState(false);
  const c = CASES[i];
  const lines = fixed ? c.after : c.before;

  return (
    <div className="rounded-[var(--radius)] border border-line-strong bg-paper shadow-[0_24px_60px_-30px_rgba(15,30,51,0.35)] overflow-hidden">
      <div className="flex items-stretch border-b border-line bg-panel" role="tablist" aria-label="Example tools">
        {CASES.map((x, n) => (
          <button
            key={x.key}
            role="tab"
            aria-selected={n === i}
            onClick={() => (setI(n), setFixed(false))}
            className={`px-4 py-2.5 text-[13px] border-r border-line ${n === i ? 'bg-paper text-ink font-medium -mb-px' : 'text-muted hover:text-ink'}`}
          >
            {x.app}
          </button>
        ))}
      </div>

      <div className="px-4 sm:px-5 pt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[13px] truncate">{c.tool}</p>
          <p className="text-[12.5px] text-muted">{c.reason}</p>
        </div>
        <div className="inline-flex p-0.5 rounded-[var(--radius)] bg-panel border border-line" role="group" aria-label="Version">
          {['As Composio ships it', 'After the fix'].map((label, n) => {
            const on = fixed === (n === 1);
            return (
              <button
                key={label}
                aria-pressed={on}
                onClick={() => setFixed(n === 1)}
                className={`px-3 py-1 text-[12.5px] rounded-[var(--radius)] transition-colors ${on ? 'bg-ink text-white' : 'text-body hover:text-ink'}`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <pre className="mx-4 sm:mx-5 mt-3 rounded-[var(--radius)] border border-line bg-[#fbfbfa] py-2 font-mono text-[12.5px] leading-[1.7] overflow-x-auto min-h-[196px]">
        {lines.map((l, n) => (
          <div
            key={`${fixed}-${n}`}
            className={`px-3 whitespace-pre-wrap break-all transition-colors duration-300 ${l.mark === 'bad' ? 'bg-bad-tint text-bad' : l.mark === 'good' ? 'bg-good-tint text-good' : 'text-body'}`}
          >
            <span aria-hidden className="inline-block w-4 select-none opacity-70">{l.mark === 'bad' ? '−' : l.mark === 'good' ? '+' : ' '}</span>
            {l.text}
          </div>
        ))}
      </pre>

      <div className={`mt-4 px-4 sm:px-5 py-3.5 border-t text-[13px] leading-relaxed ${fixed ? 'bg-good-tint/60 border-good-line' : 'bg-bad-tint/60 border-bad-line'}`} aria-live="polite">
        {fixed ? (
          <p className="flex gap-2">
            <Check size={16} className="text-good shrink-0 mt-0.5" aria-hidden />
            <span>
              <span className="font-medium text-good">Accepted by ChatGPT, checked live.</span> <span className="text-body">{c.fixed}</span>
            </span>
          </p>
        ) : (
          <p className="flex gap-2">
            <X size={16} className="text-bad shrink-0 mt-0.5" aria-hidden />
            <span className="min-w-0">
              <span className="font-medium text-bad">{c.who} {c.who.includes(' and ') ? 'refuse' : 'refuses'} it.</span>{' '}
              <span className="font-mono text-[12px] text-body break-words">{c.error}</span>
            </span>
          </p>
        )}
      </div>
    </div>
  );
}
