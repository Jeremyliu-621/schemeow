// Match each Composio tool to the vendor operation it wraps.
//
// Stage 1, deterministic: score every operation in the toolkit's spec on three signals and keep the top 5.
//   params  - overlap between the tool's argument names and the operation's parameters (names normalized:
//             max_results == maxResults), with the operation's required path parameters weighted double
//   name    - tokens of the slug vs the operation id, path and summary, with verb synonyms (list ~ fetch)
//   text    - TF-IDF cosine between the tool description and the operation's summary + description
// Stage 2, judged: when stage 1 is not decisive, Claude picks one of the 5 candidates or says none fits.
// Judgments are cached in data/partb/judge.jsonl, so reruns cost nothing.
//
//   node --env-file=.env --env-file=.env.local partb/match.mjs [toolkit ...]

import fs from 'node:fs';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { SOURCES, loadSpec } from './specs.mjs';

const GOOGLE_STANDARD = new Set(['alt', 'fields', 'key', 'oauth_token', 'prettyPrint', 'quotaUser', 'upload_protocol', 'uploadType', 'callback', '$.xgafv', 'access_token']);
const STOP = new Set(['a', 'an', 'the', 'of', 'for', 'to', 'in', 'on', 'by', 'and', 'or', 'with', 'from', 'this', 'that', 'is', 'are', 'be', 'it', 'its', 'as', 'at', 'if', 'can', 'use', 'using', 'you', 'your', 'api', 'returns', 'specified', 'given', 'id', 'ids']);
const SYN = { fetch: 'get', retrieve: 'get', read: 'get', show: 'get', find: 'search', query: 'search', insert: 'create', add: 'create', new: 'create', post: 'create', patch: 'update', modify: 'update', edit: 'update', set: 'update', remove: 'delete', destroy: 'delete', email: 'message', emails: 'messages', mail: 'message', repo: 'repository', repos: 'repositories', org: 'organization', orgs: 'organizations' };

export const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const words = (s) =>
  s
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => SYN[w] ?? w)
    .map((w) => (w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w));

export const toolParams = (t) => Object.keys(t.input_parameters?.properties ?? {});
export const opParams = (o) => Object.keys(o.params).filter((p) => !GOOGLE_STANDARD.has(p));

function tfidf(docs) {
  const df = new Map();
  const toks = docs.map((d) => words(d));
  for (const t of toks) for (const w of new Set(t)) df.set(w, (df.get(w) ?? 0) + 1);
  const n = docs.length;
  return toks.map((t) => {
    const v = new Map();
    for (const w of t) v.set(w, (v.get(w) ?? 0) + 1);
    let len = 0;
    for (const [w, c] of v) {
      const x = c * Math.log(1 + n / (df.get(w) ?? 1));
      v.set(w, x);
      len += x * x;
    }
    len = Math.sqrt(len) || 1;
    for (const [w, x] of v) v.set(w, x / len);
    return v;
  });
}
const cosine = (a, b) => {
  let s = 0;
  for (const [w, x] of a) s += x * (b.get(w) ?? 0);
  return s;
};

function scoreAll(tool, ops, opVecs, toolVec, prefix) {
  const tp = new Set(toolParams(tool).map(norm));
  const nameT = new Set(words(tool.slug.slice(prefix.length)));
  return ops
    .map((o, i) => {
      const op = opParams(o);
      const opN = new Set(op.map(norm));
      const pathReq = op.filter((p) => o.params[p].in === 'path').map(norm);
      let hit = 0;
      for (const p of tp) if (opN.has(p)) hit++;
      const pathHit = pathReq.filter((p) => tp.has(p)).length;
      // F1 over params, with required path params counted twice: they pin down the endpoint.
      const prec = tp.size ? hit / tp.size : 0;
      const rec = opN.size ? (hit + pathHit) / (opN.size + pathReq.length) : tp.size ? 0 : 1;
      const params = prec + rec ? (2 * prec * rec) / (prec + rec) : 0;
      const nameO = new Set(words(`${o.id} ${o.path.replace(/\{[^}]+\}/g, ' ')} ${o.summary}`));
      let nh = 0;
      for (const w of nameT) if (nameO.has(w)) nh++;
      const name = nameT.size ? nh / nameT.size : 0;
      const text = cosine(toolVec, opVecs[i]);
      // Does the tool's verb agree with the HTTP method? GET_X must not match DELETE /x.
      const verb = tool.slug.slice(prefix.length).split('_')[0];
      const want = /^(GET|LIST|FETCH|RETRIEVE|SEARCH|FIND|READ|DOWNLOAD|EXPORT|CHECK)$/.test(verb) ? ['GET', 'POST'] : /^(DELETE|REMOVE)$/.test(verb) ? ['DELETE', 'POST'] : /^(CREATE|ADD|INSERT|POST|SEND|UPLOAD)$/.test(verb) ? ['POST', 'PUT'] : /^(UPDATE|PATCH|MODIFY|EDIT|SET|REPLACE)$/.test(verb) ? ['PATCH', 'PUT', 'POST'] : null;
      const methodFit = !want ? 0 : want[0] === o.method ? 0.08 : want.includes(o.method) ? 0 : -0.25;
      // Sub-resources: "/issuetype/{id}/properties" is not GET_ISSUE_TYPE. Penalize an operation whose last
      // literal path segment is a sub-resource the tool's name never mentions.
      const tail = o.path.split('/').filter((x) => x && !x.startsWith('{')).pop() ?? '';
      const sub = /^(properties|property|multi|avatar|avatars|permissions|metadata|watchers|votes|worklog)$/i.test(tail) && !tool.slug.includes(tail.toUpperCase().replace(/S$/, '')) ? -0.2 : 0;
      return { i, score: 0.45 * params + 0.3 * name + 0.25 * text + methodFit + sub, params, name, text };
    })
    .sort((a, b) => b.score - a.score);
}

const JUDGE = 'data/partb/judge.jsonl';
const judged = new Map(fs.existsSync(JUDGE) ? fs.readFileSync(JUDGE, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((j) => [j.key, j]) : []);
let anthropic, openai;
const JUDGE_WITH = process.env.MATCH_JUDGE ?? 'openai'; // 'openai' (gpt-5.4-mini) or 'anthropic' (claude-haiku-5-5)

async function judge(tool, cands) {
  const key = `${tool.slug}@${tool.version}|${cands.map((c) => c.id).join(',')}`;
  if (judged.has(key)) return judged.get(key);
  const props = tool.input_parameters?.properties ?? {};
  const toolText = `${tool.slug}\n${tool.description}\nArguments: ${Object.keys(props).join(', ')}`;
  const candText = cands
    .map((o, i) => `[${i}] ${o.method} ${o.path}  (${o.id})\n${o.summary}\nParameters: ${opParams(o).join(', ')}`)
    .join('\n\n');
  const system =
    'You map a tool from an integration catalog to the single vendor API endpoint it calls. A tool may rename arguments or add convenience arguments, but it calls one primary endpoint. If the tool clearly calls an endpoint that is not among the candidates, or combines several endpoints, answer null. Reply with JSON only: {"match": <index or null>, "confidence": "high"|"medium"|"low", "why": "<12 words max>"}';
  const user = `Tool:\n${toolText}\n\nCandidate endpoints:\n${candText}`;
  let text, stop;
  if (JUDGE_WITH === 'anthropic') {
    anthropic ??= new Anthropic();
    const res = await anthropic.messages.create({ model: process.env.MATCH_MODEL ?? 'claude-haiku-5-5', max_tokens: 600, system, messages: [{ role: 'user', content: user }] });
    text = res.content.find((c) => c.type === 'text')?.text ?? '';
    stop = res.stop_reason;
  } else {
    openai ??= new OpenAI();
    const res = await openai.chat.completions.create({ model: process.env.MATCH_MODEL ?? 'gpt-5.4-mini', max_completion_tokens: 2000, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] });
    text = res.choices[0]?.message?.content ?? '';
    stop = res.choices[0]?.finish_reason;
  }
  let out;
  try {
    out = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
  } catch {
    // Don't cache a reply we couldn't read: the next run asks again.
    console.warn(`judge reply unreadable for ${tool.slug} (${stop}): ${text.slice(0, 160)}`);
    return { slug: tool.slug, match: null, confidence: 'low', why: 'judge reply unreadable' };
  }
  const rec = { key, judge: JUDGE_WITH, slug: tool.slug, match: out.match == null ? null : cands[out.match]?.id ?? null, confidence: out.confidence, why: out.why };
  judged.set(key, rec);
  fs.appendFileSync(JUDGE, JSON.stringify(rec) + '\n');
  return rec;
}

export async function matchToolkit(toolkit, tools) {
  const spec = loadSpec(toolkit);
  const prefix = (tools[0]?.slug.match(/^[A-Z0-9]+_/) ?? [''])[0];
  const opVecs = tfidf([...spec.ops.map((o) => `${o.summary} ${o.description}`.slice(0, 2000)), ...tools.map((t) => t.description)]);
  const toolVecs = opVecs.splice(spec.ops.length);
  const out = new Array(tools.length);
  const pending = [];
  tools.forEach((t, i) => {
    const ranked = scoreAll(t, spec.ops, opVecs, toolVecs[i], prefix);
    const [a, b] = ranked;
    const top = spec.ops[a.i];
    // Decisive without a judge: strong on params and name, and well clear of the runner-up.
    const decisive = a.score >= 0.6 && a.params >= 0.6 && a.score - (b?.score ?? 0) >= 0.12;
    if (decisive) out[i] = { slug: t.slug, op: top.id, how: 'score', score: +a.score.toFixed(3), margin: +(a.score - (b?.score ?? 0)).toFixed(3) };
    else pending.push({ i, t, a, top, cands: ranked.slice(0, 5).map((r) => spec.ops[r.i]) });
  });
  // Judge the rest, 8 at a time.
  let next = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      while (next < pending.length) {
        const { i, t, a, top, cands } = pending[next++];
        const j = await judge(t, cands);
        out[i] = { slug: t.slug, op: j.match, how: 'judge', confidence: j.confidence, why: j.why, score: +a.score.toFixed(3), top: top.id };
      }
    }),
  );
  return { spec, matches: out };
}

if (process.argv[1]?.endsWith('match.mjs')) {
  const all = fs.readFileSync('data/partb/tools.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const which = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SOURCES);
  const result = {};
  for (const tk of which) {
    const tools = all.filter((t) => t.toolkit.slug === tk && !t.is_deprecated);
    const { matches } = await matchToolkit(tk, tools);
    result[tk] = matches;
    const by = (f) => matches.filter(f).length;
    console.log(
      tk.padEnd(15),
      `${tools.length} tools: ${by((m) => m.how === 'score')} by score, ${by((m) => m.how === 'judge' && m.op && m.confidence === 'high')} judged high, ${by((m) => m.how === 'judge' && m.op && m.confidence !== 'high')} judged medium/low, ${by((m) => !m.op)} no match`,
    );
  }
  const file = 'data/partb/matches.json';
  const prev = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  fs.writeFileSync(file, JSON.stringify({ ...prev, ...result }, null, 1));
}
