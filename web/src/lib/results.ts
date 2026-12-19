import raw from '@/data/results.json';

export type ProviderId = 'openai' | 'anthropic' | 'gemini';
export type Bucket = 'sdk' | 'shape' | 'name';

export type ProviderResult = {
  failing: number;
  ok: number;
  unchecked: number;
  toolkits: number;
  buckets: Record<Bucket, number>;
} | null;

export type Results = {
  at: string | null;
  totalTools: number;
  totalToolkits: number;
  providers: Record<ProviderId, ProviderResult>;
  toolkits: Record<string, { tools: number; failing: Partial<Record<ProviderId, number>> }>;
  tools: [slug: string, toolkit: string, provider: ProviderId, bucket: Bucket, reason: string][];
};

export const results = raw as unknown as Results;

export const PROVIDERS: { id: ProviderId; name: string; model: string }[] = [
  { id: 'openai', name: 'ChatGPT', model: 'OpenAI API' },
  { id: 'anthropic', name: 'Claude', model: 'Anthropic API' },
  { id: 'gemini', name: 'Gemini', model: 'Google Gemini API' },
];

export const BUCKETS: { id: Bucket; color: string; tint: string; short: string }[] = [
  { id: 'sdk', color: '#e87a6f', tint: '#fcebe9', short: 'Composio’s SDK crashes' },
  { id: 'shape', color: '#9b8fe0', tint: '#ece9fb', short: 'AI rejects the inputs' },
  { id: 'name', color: '#6f8bc4', tint: '#e6eaf3', short: 'AI rejects the name' },
];

export const fmt = (n: number) => n.toLocaleString('en-US');

export const checkedProviders = PROVIDERS.filter((p) => results.providers[p.id]);

/** Tools that fail on at least one checked provider. */
export const failingAnywhere = new Set(results.tools.map((t) => t[0])).size;
