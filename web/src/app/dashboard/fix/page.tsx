import heal from '@/data/heal.json';
import { fmt } from '@/lib/results';
import { KpiTile, Row, RowGroup, Section } from '@/components/ui';

const pctOf = (a: number, b: number) => `${((a / b) * 100).toFixed(1)}%`;

function Code({ children }: { children: string }) {
  return <pre className="mt-2 rounded-[var(--radius)] border border-line bg-bg-subtle px-4 py-3 text-[12.5px] leading-relaxed font-mono overflow-x-auto">{children}</pre>;
}

export default function FixPage() {
  return (
    <div className="space-y-10">
      <div className="max-w-[72ch]">
        <p className="text-[15px] text-body leading-relaxed">
          Finding broken tools is half the job. The healer rewrites each broken tool so Composio’s SDK loads it and the AI accepts it, and lists every
          change. Exact fixes accept the same arguments as before. Looser ones move a rule the AI can’t take, like a regex or a combination of
          arguments, into the description, where the model still reads it and the vendor’s API still enforces it.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <KpiTile label="Broken before" value={fmt(heal.before)} note="tools that failed with ChatGPT in Part A" />
        <KpiTile label="Accepted after healing" value={fmt(heal.fixed)} tone="#3f7d4e" note={`${pctOf(heal.fixed, heal.before)}, checked live against OpenAI`} />
        <KpiTile label="Exact fixes only" value={fmt(heal.exact)} note="no argument accepted before is refused now, or vice versa" />
        <KpiTile label="Still broken" value={fmt(heal.before - heal.fixed)} note="too big for any model, or too deep for the SDK" />
      </div>

      <Section label="By reason">
        <RowGroup>
          {heal.causes.map((c) => (
            <Row key={c.reason} className="grid grid-cols-[1fr_160px_90px] gap-3 items-center">
              <span className="text-[14px]">{c.reason}</span>
              <span className="h-1.5 rounded-full bg-bg-strong overflow-hidden">
                <span className="block h-full bg-[#5f9b6e]" style={{ width: `${(c.fixed / c.tools) * 100}%` }} />
              </span>
              <span className="text-[14px] num text-right">
                {fmt(c.fixed)} / {fmt(c.tools)}
              </span>
            </Row>
          ))}
        </RowGroup>
      </Section>

      <Section label="Use it">
        <RowGroup>
          <Row>
            <p className="text-[14px] font-medium">In your app: one option on tools.get</p>
            <p className="text-[13px] text-muted">Without it, one bad regex makes Exa’s whole toolkit throw. With it, all 65 Exa tools load and 15 are healed on the way.</p>
            <Code>{`import { healSchema } from 'tool-conformance/modifier'   // npm i github:Jeremyliu-621/tool-conformance

const tools = await composio.tools.get(userId, { toolkits: ['exa'] }, { modifySchema: healSchema })`}</Code>
          </Row>
          <Row>
            <p className="text-[14px] font-medium">In a terminal or CI</p>
            <p className="text-[13px] text-muted">`check` exits 1 when a tool is broken, so it can gate a deploy. `watch` re-checks, heals what newly broke, and alerts only when it matters.</p>
            <Code>{`npx github:Jeremyliu-621/tool-conformance check exa     # 65 tools checked: 15 broken
npx github:Jeremyliu-621/tool-conformance heal exa --out fixed.json
npx github:Jeremyliu-621/tool-conformance drift GITHUB_SEARCH_REPOSITORIES
npx github:Jeremyliu-621/tool-conformance watch exa github --notify`}</Code>
          </Row>
          <Row>
            <p className="text-[14px] font-medium">For agents: an MCP server</p>
            <p className="text-[13px] text-muted">Three tools: check_tools, heal_tools and tool_drift. An agent can check its own tools before it uses them, and get working definitions back.</p>
            <Code>{`{
  "mcpServers": {
    "tool-conformance": { "command": "npx", "args": ["github:Jeremyliu-621/tool-conformance", "mcp"], "env": { "COMPOSIO_API_KEY": "…" } }
  }
}`}</Code>
          </Row>
        </RowGroup>
      </Section>

      <Section label="Still broken" count={heal.still.length}>
        <RowGroup>
          {heal.still.map(([slug, err]) => (
            <Row key={slug} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-x-4 gap-y-1">
              <span className="font-mono text-[13px] break-all">{slug}</span>
              <span className="text-[12.5px] text-muted break-words">{String(err).slice(0, 140)}</span>
            </Row>
          ))}
        </RowGroup>
      </Section>
    </div>
  );
}
