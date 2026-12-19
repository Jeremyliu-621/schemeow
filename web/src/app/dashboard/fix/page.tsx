import { fmt, healStats as heal } from '@/lib/results';
import { Code, Flow, Lead, Meter, Panel } from '@/components/ui';

export default function FixPage() {
  return (
    <div className="space-y-6">
      <Lead>
        The fixer rewrites each broken tool so Composio’s SDK loads it and the AI accepts it. Most fixes are exact. The rest move a rule the AI can’t take into
        the tool’s description, where the model still reads it.
      </Lead>

      <Flow
        steps={[
          { value: fmt(heal.before), label: 'broken with ChatGPT', tone: 'bad' },
          { value: fmt(heal.fixed), label: 'accepted after fixing', sub: `${((heal.fixed / heal.before) * 100).toFixed(1)}%, checked live with OpenAI`, tone: 'good' },
          { value: fmt(heal.exact), label: 'exact fixes', sub: 'accept exactly the same arguments as before' },
          { value: fmt(heal.before - heal.fixed), label: 'still broken', sub: 'listed at the bottom' },
        ]}
      />

      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-4 items-start">
        <Panel title="Fixed, by reason" flush>
          {heal.causes.map((c) => (
            <div key={c.reason} className="grid grid-cols-[minmax(0,1fr)_100px_100px] gap-3 items-center px-5 py-2.5 border-b border-line last:border-b-0">
              <span className="text-[13.5px]">{c.reason}</span>
              <Meter value={c.fixed} max={c.tools} color={c.fixed === c.tools ? 'var(--good)' : c.fixed ? '#7fb592' : 'var(--bad)'} />
              <span className="text-[13px] num text-right">
                {fmt(c.fixed)} <span className="text-muted">/ {fmt(c.tools)}</span>
              </span>
            </div>
          ))}
        </Panel>

        <Panel title="Use it" note="Three ways in, depending on who is fixing the tools.">
          <div className="space-y-5">
            <div>
              <p className="text-[14px] font-medium">In an app: one option when loading tools</p>
              <p className="text-[13px] text-muted mb-2">Without it, one bad tool makes all of Exa fail to load. With it, all 65 Exa tools load and 15 are fixed on the way.</p>
              <Code>{`import { healSchema } from 'tool-conformance/modifier'

const tools = await composio.tools.get(userId, { toolkits: ['exa'] }, { modifySchema: healSchema })`}</Code>
            </div>
            <div>
              <p className="text-[14px] font-medium">In a terminal or CI</p>
              <p className="text-[13px] text-muted mb-2">`check` fails the build when a tool is broken. `watch` re-checks, fixes what newly broke, and alerts only when it matters.</p>
              <Code>{`npx github:Jeremyliu-621/tool-conformance check exa
npx github:Jeremyliu-621/tool-conformance heal exa --out fixed.json
npx github:Jeremyliu-621/tool-conformance watch exa github --notify`}</Code>
            </div>
            <div>
              <p className="text-[14px] font-medium">For agents: an MCP server</p>
              <p className="text-[13px] text-muted mb-2">An agent can check its own tools before using them, and get working versions back.</p>
              <Code>{`{ "mcpServers": { "tool-conformance": {
    "command": "npx", "args": ["github:Jeremyliu-621/tool-conformance", "mcp"] } } }`}</Code>
            </div>
          </div>
        </Panel>
      </div>

      <Panel title="Still broken" note={`${heal.still.length} tools the fixer can’t repair, and why`} flush>
        {heal.still.map(([slug, err]) => (
          <div key={slug} className="grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-x-4 gap-y-1 px-5 py-2.5 border-b border-line last:border-b-0">
            <span className="font-mono text-[12.5px] break-all">{slug}</span>
            <span className="text-[12.5px] text-muted break-words">{String(err).slice(0, 140)}</span>
          </div>
        ))}
      </Panel>
    </div>
  );
}
