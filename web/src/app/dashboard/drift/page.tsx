'use client';

import { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { APP_NAMES, SEVERITY, drift, pct, show, type Finding } from '@/lib/drift';
import { fmt } from '@/lib/results';
import { Chip, KpiTile, Row, RowGroup, SearchInput, Section } from '@/components/ui';

const ho = drift.eval.heldOutFrozen;
const hoAfter = drift.eval.after.heldOut;
const tune = drift.eval.after.tuning;
const r2 = drift.eval.round2Frozen;
const r2After = drift.eval.after.round2;
const fixes = Object.values(drift.eval.fixes ?? {});
const fixTotal = fixes.reduce((a, f) => a + f.fixes, 0);
const fixOk = fixes.reduce((a, f) => a + (f.resolved === f.fixes && !f.introduced ? f.fixes : f.resolved), 0);

function LabelBadge({ f }: { f: Finding }) {
  if (f.label === 'real') return <span className="text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[#e3eae4] text-[#3f6b4a]" title={f.note ?? ''}>checked</span>;
  if (f.label === 'unclear') return <span className="text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[#f6ecd9] text-[#8a6420]" title={f.note ?? ''}>unclear</span>;
  if (f.label === 'fp') return <span className="text-[11px] px-1.5 py-0.5 rounded-[2px] bg-bg-strong text-muted" title={f.note ?? ''}>false alarm</span>;
  return null;
}

export default function DriftPage() {
  const [app, setApp] = useState<string | null>(null);
  const [kind, setKind] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(60);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return drift.findings.filter(
      (f) => (!app || f.toolkit === app) && (!kind || f.kind === kind) && (!s || f.tool.toLowerCase().includes(s) || (f.param ?? '').toLowerCase().includes(s)),
    );
  }, [app, kind, q]);

  const apps = Object.entries(drift.toolkits).sort((a, b) => b[1].findings - a[1].findings);
  const maxKind = Math.max(...drift.kinds.map((k) => k.count));

  return (
    <div className="space-y-10">
      <div className="max-w-[72ch]">
        <p className="text-[15px] text-body leading-relaxed">
          Part A asked whether the AI accepts each tool. This page asks whether each tool still matches the API it calls. Every tool in 15 apps was paired
          with the endpoint it wraps in the vendor’s own published spec (Google’s discovery documents and the OpenAPI files of GitHub, Stripe, Box, Jira, Trello, Discord and
          Twilio), then compared: allowed values, required arguments, types, OAuth scopes, deprecations and read/write hints. Every finding comes with a fix.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiTile label="Tools compared" value={fmt(drift.totals.compared)} note={`of ${fmt(drift.totals.tools)} tools in ${drift.totals.toolkits} apps`} />
        <KpiTile label="Disagreements" value={fmt(drift.totals.findings)} note={`in ${fmt(drift.totals.toolsWithFindings)} tools`} />
        <KpiTile label="High severity" value={fmt(drift.totals.high)} tone={SEVERITY.high.color} note="calls that fail, or do something the agent didn’t ask for" />
        <KpiTile label="Fixes that work" value={`${fixOk}/${fixTotal}`} note="patches that remove their finding and add none, re-checked" />
      </div>

      <Section label="How sure we are">
        <RowGroup>
          <Row className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-baseline">
            <div>
              <p className="text-[14px] font-medium">Apps the rules were built on</p>
              <p className="text-[13px] text-muted">Every finding read by hand. These apps shaped the rules, so this number flatters the checker.</p>
            </div>
            <p className="text-[14px] num">
              {tune.real} right, {tune.fp} wrong, {tune.unclear} unclear · <span className="font-medium">{pct(tune.real, tune.real + tune.fp)}</span>
            </p>
          </Row>
          <Row className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-baseline">
            <div>
              <p className="text-[14px] font-medium">Box and Jira, held out</p>
              <p className="text-[13px] text-muted">
                Added after the rules were frozen (the rules file’s hash is committed). The {ho.fp} wrong findings came from five patterns: file uploads, query
                strings, “either this or that” arguments, POST endpoints that only read, and two bad matches. Fixing those removed all {ho.fp} and none of the{' '}
                {ho.real} right ones.
              </p>
            </div>
            <p className="text-[14px] num">
              {ho.real} right, {ho.fp} wrong · <span className="font-medium">{pct(ho.real, ho.real + ho.fp)}</span>
              <span className="text-muted"> → {pct(hoAfter.real, hoAfter.real + hoAfter.fp)} after</span>
            </p>
          </Row>
          <Row className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-baseline">
            <div>
              <p className="text-[14px] font-medium">Trello, Discord and Twilio, second held-out round</p>
              <p className="text-[13px] text-muted">
                Same protocol, rules frozen again. Half wrong, from three new causes: Slack’s published spec is archived and dates from 2020 (now
                skipped by a freshness check), Trello’s tools use a different OAuth scope system than its spec (now detected per app), and form-encoded
                fields where every value is text. On first contact with new apps the checker is right 50–70% of the time; each round makes it better.
              </p>
            </div>
            <p className="text-[14px] num">
              {r2.real} right, {r2.fp} wrong · <span className="font-medium">{pct(r2.real, r2.real + r2.fp)}</span>
              <span className="text-muted"> → {pct(r2After.real, r2After.real + r2After.fp)} after</span>
            </p>
          </Row>
          <Row className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-baseline">
            <div>
              <p className="text-[14px] font-medium">Planted bugs caught</p>
              <p className="text-[13px] text-muted">
                One known defect planted in each of ~150 correctly matched tools per check. Measures the checks, not the matching, and not kinds of drift no
                check looks for.
              </p>
            </div>
            <p className="text-[14px] num">
              {fmt(Object.values(drift.eval.recall).reduce((a, r) => a + r.caught, 0))} of {fmt(Object.values(drift.eval.recall).reduce((a, r) => a + r.planted, 0))} ·{' '}
              <span className="font-medium">
                {pct(
                  Object.values(drift.eval.recall).reduce((a, r) => a + r.caught, 0),
                  Object.values(drift.eval.recall).reduce((a, r) => a + r.planted, 0),
                )}
              </span>
            </p>
          </Row>
        </RowGroup>
      </Section>

      <Section label="What drifted" trailing={kind ? <button onClick={() => setKind(null)} className="text-[12px] text-muted hover:text-ink underline underline-offset-2">Show all</button> : null}>
        <RowGroup>
          {drift.kinds.map((k) => (
            <button
              key={k.kind}
              onClick={() => (setKind(kind === k.kind ? null : k.kind), setLimit(60))}
              aria-pressed={kind === k.kind}
              className={`w-full text-left px-4 py-3 border-b border-line last:border-b-0 grid grid-cols-[12px_1fr_auto] sm:grid-cols-[12px_1fr_220px_56px] gap-3 items-center transition-colors ${kind === k.kind ? 'bg-black/[0.04]' : 'hover:bg-black/[0.02]'}`}
            >
              <span className="w-2 h-2 rounded-full" style={{ background: SEVERITY[k.severity].color }} title={`${SEVERITY[k.severity].name} severity`} />
              <span className="text-[14px]">{k.title}</span>
              <span className="hidden sm:block h-1.5 rounded-full bg-bg-strong overflow-hidden">
                <span className="block h-full" style={{ width: `${(k.count / maxKind) * 100}%`, background: SEVERITY[k.severity].color }} />
              </span>
              <span className="text-[14px] num text-right">{fmt(k.count)}</span>
            </button>
          ))}
        </RowGroup>
      </Section>

      <Section label="Findings" count={list.length}>
        <div className="flex flex-col gap-3 mb-3">
          <div className="flex flex-wrap gap-2">
            <Chip active={!app} onClick={() => setApp(null)}>
              All apps
            </Chip>
            {apps.filter(([, c]) => c.findings).map(([tk, c]) => (
              <Chip key={tk} active={app === tk} onClick={() => (setApp(app === tk ? null : tk), setLimit(60))}>
                {APP_NAMES[tk] ?? tk} <span className="opacity-60 num">{c.findings}</span>
              </Chip>
            ))}
          </div>
          <SearchInput value={q} onChange={setQ} placeholder="Search tools or arguments" label="Search findings" />
        </div>
        <RowGroup>
          {list.slice(0, limit).map((f) => (
            <Row key={f.id} className="grid grid-cols-[12px_1fr] gap-3">
              <span className="mt-1.5 w-2 h-2 rounded-full" style={{ background: SEVERITY[f.severity].color }} />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-[13px] break-all">{f.tool}</span>
                  {f.param && <span className="font-mono text-[12px] text-muted">.{f.param}</span>}
                  <LabelBadge f={f} />
                </div>
                <p className="text-[13px] text-body mt-0.5">{drift.kinds.find((k) => k.kind === f.kind)?.title}</p>
                <div className="mt-2 grid grid-cols-1 md:grid-cols-2 gap-2 text-[12.5px]">
                  {show(f.tool_value) && (
                    <div className="rounded-[2px] bg-bg-subtle border border-line px-2.5 py-1.5 min-w-0">
                      <span className="text-muted">Composio: </span>
                      <span className="font-mono break-words">{show(f.tool_value)}</span>
                    </div>
                  )}
                  <div className="rounded-[2px] bg-bg-subtle border border-line px-2.5 py-1.5 min-w-0">
                    <span className="text-muted">{APP_NAMES[f.toolkit] ?? f.toolkit}: </span>
                    <span className="font-mono break-words">{show(f.vendor_value)}</span>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[12px] text-muted">
                  <span className="font-mono">
                    {f.method} {f.path}
                  </span>
                  {f.docs && (
                    <a href={f.docs} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-ink underline underline-offset-2">
                      vendor docs <ExternalLink size={11} />
                    </a>
                  )}
                  {f.note && <span>{f.note}</span>}
                </div>
              </div>
            </Row>
          ))}
          {list.length === 0 && <Row className="text-[14px] text-muted">No findings match. Clear a filter to see more.</Row>}
        </RowGroup>
        {list.length > limit && (
          <button onClick={() => setLimit(limit + 100)} className="mt-3 text-[13px] text-muted hover:text-ink underline underline-offset-2">
            Show {Math.min(100, list.length - limit)} more
          </button>
        )}
      </Section>

      <Section label="Apps and their specs">
        <RowGroup>
          <div className="hidden sm:grid grid-cols-[1.2fr_2fr_80px_80px_80px] gap-3 px-4 py-2 border-b border-line text-[12px] text-muted">
            <span>App</span>
            <span>Compared against</span>
            <span className="text-right">Tools</span>
            <span className="text-right">Compared</span>
            <span className="text-right">Findings</span>
          </div>
          {apps.map(([tk, c]) => (
            <Row key={tk} className="grid grid-cols-2 sm:grid-cols-[1.2fr_2fr_80px_80px_80px] gap-x-3 gap-y-1 items-baseline">
              <span className="text-[14px]">
                {APP_NAMES[tk] ?? tk}
                {c.heldOut && <span className="ml-2 text-[11px] px-1.5 py-0.5 rounded-[2px] bg-[#e6eaf3] text-[#45608f]">{c.heldOut === 'round2' ? 'held out, round 2' : 'held out'}</span>}
                {c.skipped && <span className="ml-2 text-[11px] px-1.5 py-0.5 rounded-[2px] bg-bg-strong text-muted" title={c.skipped}>spec too old</span>}
              </span>
              <span className="text-[12.5px] text-muted sm:order-none order-last col-span-2 sm:col-span-1">{c.spec}</span>
              <span className="text-[14px] num text-right">{fmt(c.tools)}</span>
              <span className="text-[14px] num text-right hidden sm:block">{fmt(c.compared)}</span>
              <span className="text-[14px] num text-right hidden sm:block">{fmt(c.findings)}</span>
            </Row>
          ))}
        </RowGroup>
        <p className="mt-3 text-[13px] text-muted max-w-[72ch]">
          Not shown as findings: {fmt(drift.coverageOnly.missing_param)} tools that leave out arguments the API supports, and {fmt(drift.coverageOnly.unknown_param)}{' '}
          arguments with no counterpart in the spec. Most are convenience arguments a wrapper adds on purpose. The exception is Stripe: arguments that older
          Stripe specs had are reported above as removed, with the last API version that accepted them.
        </p>
      </Section>
    </div>
  );
}
