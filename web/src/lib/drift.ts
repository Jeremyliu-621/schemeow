import raw from '@/data/drift.json';

export type Severity = 'high' | 'medium' | 'low';
export type Label = 'real' | 'fp' | 'unclear' | null;

export type Finding = {
  id: string;
  kind: string;
  severity: Severity;
  toolkit: string;
  tool: string;
  method: string;
  path: string;
  param: string | null;
  vendor_param: string | null;
  tool_value: unknown;
  vendor_value: unknown;
  label: Label;
  note: string | null;
  docs: string | null;
};

type Split = { real: number; fp: number; unclear: number; findings: number };

export type Drift = {
  at: string;
  totals: { toolkits: number; tools: number; compared: number; findings: number; toolsWithFindings: number; high: number };
  eval: {
    heldOutFrozen: Split;
    round2Frozen: Split;
    fixes: Record<string, { fixes: number; resolved: number; introduced: number }> | null;
    tuningFrozen: Split;
    after: { tuning: Split; heldOut: Split; round2: Split };
    recall: Record<string, { planted: number; caught: number; recall: number | null }>;
  };
  kinds: { kind: string; title: string; severity: Severity; count: number; real: number; fp: number; unclear: number; toolkits: Record<string, number> }[];
  toolkits: Record<string, { tools: number; compared: number; unmatched: number; spec: string; version: string; ops: number; heldOut: boolean | string; skipped?: string; scopes?: string; findings: number; toolsWithFindings: number }>;
  coverageOnly: { missing_param: number; unknown_param: number };
  stripeVersions: string[];
  findings: Finding[];
};

export const drift = raw as unknown as Drift;

export const SEVERITY: Record<Severity, { color: string; name: string }> = {
  high: { color: '#d4574a', name: 'High' },
  medium: { color: '#d99a3d', name: 'Medium' },
  low: { color: '#a8a29e', name: 'Low' },
};

export const APP_NAMES: Record<string, string> = {
  gmail: 'Gmail', googlecalendar: 'Google Calendar', googledrive: 'Google Drive', googlesheets: 'Google Sheets', googledocs: 'Google Docs',
  googletasks: 'Google Tasks', youtube: 'YouTube', github: 'GitHub', stripe: 'Stripe', box: 'Box', jira: 'Jira', trello: 'Trello', discord: 'Discord', twilio: 'Twilio', slack: 'Slack',
};

export const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(a === b ? 0 : 1)}%` : '–');

export const show = (v: unknown): string => {
  if (v == null || v === '') return '';
  if (Array.isArray(v)) return v.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(', ');
  return typeof v === 'string' ? v : JSON.stringify(v);
};
