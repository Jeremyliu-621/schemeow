import raw from '@/data/results.json';
import heal from '@/data/heal.json';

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

export const REASONS: { bucket: Bucket; title: string; body: string; example: string; error: string; fix: string }[] = [
  {
    bucket: 'sdk',
    title: 'Composio’s SDK crashes while loading the tool',
    body: 'Some inputs carry a text rule (a regex) the SDK refuses to run because it could hang. Instead of dropping that one rule, the SDK throws, so asking for the app’s tools fails for all of them. Both the TypeScript and Python SDKs do this.',
    example: 'EXA_CANCEL_WEBSET',
    error: 'InvalidPatternError: … native fallback requires maxLength at most 1000',
    fix: 'Composio: rewrite the rules in the catalog (six rewrites cover most of them), or skip just the bad tool with a warning.',
  },
  {
    bucket: 'shape',
    title: 'The AI rejects the tool’s inputs',
    body: 'Each AI has rules for how a tool describes its inputs. Claude, for example, wants one plain list of fields, and refuses tools whose inputs are “either these fields or those”. Composio’s adapter sends them as is.',
    example: 'BAMBOOHR_UPLOAD_EMPLOYEE_FILE',
    error: 'input_schema does not support oneOf, allOf, or anyOf at the top level',
    fix: 'Composio’s provider adapter: reshape the inputs into a form that AI accepts before sending.',
  },
  {
    bucket: 'name',
    title: 'The AI rejects the tool’s name',
    body: 'Claude and ChatGPT don’t allow dots in a tool name. Gemini doesn’t allow a name that starts with a digit. The adapter sends the tool’s ID unchanged.',
    example: 'BEATRA_MCP_BEATRA.ASSETS.UPLOAD',
    error: "name: String should match pattern '^[a-zA-Z0-9_-]{1,128}$'",
    fix: 'Composio’s adapter: rename the tool when sending and map it back when the AI calls it. A fix for Gemini is written.',
  },
];

export const bucketColor = (b: Bucket) => BUCKETS.find((x) => x.id === b)!.color;

/** Tools the healer could not fix (checked live against OpenAI). Everything else that breaks has a working fix. */
export const stillBroken = new Set(heal.still.map((s) => s[0] as string));
export const healStats = heal;

/** One entry per broken tool, with every AI it fails on. */
export type BrokenTool = { slug: string; toolkit: string; fixed: boolean; fails: { provider: ProviderId; bucket: Bucket; reason: string }[] };
export const BROKEN: BrokenTool[] = (() => {
  const m = new Map<string, BrokenTool>();
  for (const [slug, toolkit, provider, bucket, reason] of results.tools) {
    const t = m.get(slug) ?? { slug, toolkit, fixed: !stillBroken.has(slug), fails: [] };
    t.fails.push({ provider, bucket, reason });
    m.set(slug, t);
  }
  return [...m.values()].sort((a, b) => a.slug.localeCompare(b.slug));
})();

/** Per app: how many tools break anywhere, and how many of those the healer fixes. */
export const APP_HEALTH = (() => {
  const m: Record<string, { broken: number; fixed: number; sdk: boolean }> = {};
  for (const t of BROKEN) {
    const a = (m[t.toolkit] ??= { broken: 0, fixed: 0, sdk: false });
    a.broken++;
    if (t.fixed) a.fixed++;
    if (t.fails.some((f) => f.bucket === 'sdk')) a.sdk = true;
  }
  return m;
})();

export const GEMINI_NOTE = 'Not finished: the run stopped when the API credit ran out.';
