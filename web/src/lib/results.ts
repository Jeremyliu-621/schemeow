import raw from '@/data/results.json';

export type ProviderId = 'openai' | 'anthropic' | 'gemini';
export type CauseId = 'lookahead' | 'backtracking' | 'union' | 'name' | 'deep' | 'dialect' | 'other';

export type ProviderResult = {
  failing: number;
  ok: number;
  unchecked: number;
  toolkits: number;
  byCause: Partial<Record<CauseId, number>>;
} | null;

export type Results = {
  at: string | null;
  totalTools: number;
  totalToolkits: number;
  providers: Record<ProviderId, ProviderResult>;
  causes: { id: CauseId; title: string; where: 'SDK' | 'Adapter' | 'Catalog'; body: string }[];
  toolkits: Record<string, { tools: number; failing: Partial<Record<ProviderId, number>> }>;
  tools: [slug: string, toolkit: string, provider: ProviderId, cause: CauseId][];
};

export const results = raw as unknown as Results;

export const PROVIDERS: { id: ProviderId; name: string; adapter: string }[] = [
  { id: 'openai', name: 'OpenAI', adapter: '@composio/core (OpenAIProvider)' },
  { id: 'anthropic', name: 'Anthropic', adapter: '@composio/anthropic' },
  { id: 'gemini', name: 'Gemini', adapter: '@composio/google' },
];

export const fmt = (n: number) => n.toLocaleString('en-US');
export const pct = (n: number, of: number) => `${((n / of) * 100).toFixed(2)}%`;

/** Tools that fail on at least one provider that has been checked. */
export function failingAnywhere(r: Results) {
  return new Set(r.tools.map((t) => t[0])).size;
}
