// Normalize vendor API specs into one shape: a list of operations.
//
//   { id, method, path, summary, description, deprecated, scopes: [] | null,
//     params: { [name]: { in, type, enum, required, minimum, maximum, default, deprecated, description } } }
//
// Two source formats:
//   - Google API Discovery documents (https://developers.google.com/discovery)
//   - OpenAPI 3 (GitHub's rest-api-description, Stripe's openapi)
//
// Only the first level of a request body is flattened into params: Composio tools expose body fields
// as top-level arguments, so that's the level a comparison can line up.

import fs from 'node:fs';

const SPECS = 'data/partb/specs';

export const SOURCES = {
  gmail: { file: 'google-gmail.json', kind: 'discovery', label: 'Gmail API v1 discovery document' },
  googlecalendar: { file: 'google-calendar.json', kind: 'discovery', label: 'Calendar API v3 discovery document' },
  googledrive: { file: 'google-drive.json', also: ['google-drive-v2.json'], kind: 'discovery', label: 'Drive API v3 (and v2) discovery documents' },
  googlesheets: { file: 'google-sheets.json', kind: 'discovery', label: 'Sheets API v4 discovery document' },
  googledocs: { file: 'google-docs.json', kind: 'discovery', label: 'Docs API v1 discovery document' },
  googletasks: { file: 'google-tasks.json', kind: 'discovery', label: 'Tasks API v1 discovery document' },
  youtube: { file: 'google-youtube.json', kind: 'discovery', label: 'YouTube Data API v3 discovery document' },
  github: { file: 'github.json', kind: 'openapi', label: 'github/rest-api-description (api.github.com)' },
  stripe: { file: 'stripe.json', kind: 'openapi', label: 'stripe/openapi spec3' },
  // Held out: added after the rules were frozen, to measure precision on toolkits the rules never saw.
  box: { file: 'box.json', kind: 'openapi', label: 'box/box-openapi', heldOut: true },
  // Second held-out round: added after the Box/Jira fixes, labeled before any rule changed again.
  trello: { file: 'trello.json', kind: 'openapi', label: 'Trello REST API (developer.atlassian.com)', heldOut: 'round2' },
  discord: { file: 'discord.json', kind: 'openapi', label: 'discord/discord-api-spec', heldOut: 'round2' },
  twilio: { file: 'twilio.json', kind: 'openapi', label: 'twilio/twilio-oai (api v2010)', heldOut: 'round2' },
  // Freshness gate: Slack's repo is archived and the spec was last updated 2020-10-06. Comparing against
  // it measures the spec's age, not Composio's drift (round 2 showed exactly that), so it is skipped.
  slack: { file: 'slack.json', kind: 'openapi', label: 'slackapi/slack-api-specs (Web API, Swagger 2)', heldOut: 'round2', stale: 'archived; last updated 2020-10-06' },
  jira: { file: 'jira.json', kind: 'openapi', label: 'Jira Cloud platform REST API v3 (developer.atlassian.com)', heldOut: true },
};

// Every JSON type a schema allows (`anyOf: [integer, {enum:['now']}]` allows integer and string).
export const typesOf = (s) => {
  if (!s) return [];
  const own = Array.isArray(s.type) ? s.type : s.type ? [s.type] : s.enum ? [...new Set(s.enum.map((v) => (typeof v === 'number' ? 'number' : typeof v)))] : [];
  const sub = [...(s.anyOf ?? []), ...(s.oneOf ?? [])].flatMap(typesOf);
  return [...new Set([...own, ...sub])].filter((t) => t !== 'null');
};

const typeOf = (s) => {
  if (!s) return undefined;
  if (Array.isArray(s.type)) return s.type.filter((t) => t !== 'null')[0];
  if (s.type) return s.type;
  for (const k of ['anyOf', 'oneOf']) if (s[k]) return s[k].map(typeOf).filter(Boolean)[0];
  return undefined;
};

// ---------- Google discovery ----------
function* discoveryMethods(node) {
  for (const m of Object.values(node.methods ?? {})) yield m;
  for (const r of Object.values(node.resources ?? {})) yield* discoveryMethods(r);
}

function fromDiscovery(doc) {
  const schemas = doc.schemas ?? {};
  const ops = [];
  for (const m of discoveryMethods(doc)) {
    const params = {};
    for (const [name, p] of Object.entries(m.parameters ?? {})) {
      params[name] = {
        in: p.location,
        // Google sends int64/uint64 as strings; record the meaning, not the wire type.
        type: p.type === 'string' && /int(32|64)/.test(p.format ?? '') ? 'integer' : p.type,
        format: p.format,
        enum: p.enum,
        enumDeprecated: p.enumDeprecated,
        required: !!p.required,
        minimum: p.minimum != null ? Number(p.minimum) : undefined,
        maximum: p.maximum != null ? Number(p.maximum) : undefined,
        default: p.default,
        deprecated: !!p.deprecated,
        description: p.description,
      };
    }
    const body = m.request?.$ref ? schemas[m.request.$ref] : null;
    for (const [name, p] of Object.entries(body?.properties ?? {})) {
      if (params[name]) continue;
      params[name] = { in: 'body', type: p.$ref ? 'object' : p.type === 'string' && /int(32|64)/.test(p.format ?? '') ? 'integer' : p.type, format: p.format, enum: p.enum, required: false, deprecated: !!p.deprecated, description: p.description, readOnly: !!p.readOnly || /output only/i.test(p.description ?? '') };
    }
    ops.push({
      id: m.id,
      method: m.httpMethod,
      path: m.flatPath ?? m.path,
      summary: (m.description ?? '').split('. ')[0],
      description: m.description ?? '',
      deprecated: !!m.deprecated,
      scopes: m.scopes ?? [],
      params,
    });
  }
  return ops;
}

// ---------- OpenAPI 3 ----------
function resolver(doc) {
  const cache = new Map();
  const get = (ref) => {
    if (cache.has(ref)) return cache.get(ref);
    const v = ref.replace(/^#\//, '').split('/').reduce((o, k) => o?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], doc);
    cache.set(ref, v);
    return v;
  };
  const deref = (s, depth = 0) => (s?.$ref && depth < 8 ? deref(get(s.$ref), depth + 1) : s);
  return deref;
}

function bodyProperties(schema, deref, depth = 0) {
  schema = deref(schema);
  if (!schema || depth > 4) return {};
  let out = { ...(schema.properties ?? {}) };
  for (const part of schema.allOf ?? []) out = { ...out, ...bodyProperties(part, deref, depth + 1) };
  // A body that is "one of" several shapes: offer the union, each optional.
  // When several branches define the same field, keep the union of their enum values.
  for (const part of [...(schema.oneOf ?? []), ...(schema.anyOf ?? [])]) {
    for (const [k, v0] of Object.entries(bodyProperties(part, deref, depth + 1))) {
      const v = deref(v0);
      if (!out[k]) out[k] = { ...v, _optionalBranch: true };
      else if (out[k].enum && v.enum) out[k] = { ...out[k], enum: [...new Set([...out[k].enum, ...v.enum])] };
      else if (out[k].enum && !v.enum) out[k] = { ...out[k], enum: undefined };
    }
  }
  const req = new Set(schema.required ?? []);
  for (const k of Object.keys(out)) out[k] = { ...deref(out[k]), _required: req.has(k) && !out[k]._optionalBranch };
  return out;
}

function fromOpenAPI(doc) {
  const deref = resolver(doc);
  const ops = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    const shared = item.parameters ?? [];
    for (const method of ['get', 'post', 'put', 'patch', 'delete']) {
      const op = item[method];
      if (!op) continue;
      const params = {};
      for (const raw of [...shared, ...(op.parameters ?? [])]) {
        const p = deref(raw);
        if (!p?.name) continue;
        // Swagger 2 (Slack) puts the type on the parameter itself and sends form fields as formData.
        if (p.in === 'body' && p.schema) {
          for (const [name, bs] of Object.entries(bodyProperties(p.schema, deref))) params[name] ??= { in: 'body', type: typeOf(bs), types: typesOf(bs), enum: bs.enum ?? deref(bs.items)?.enum, required: !!bs._required, deprecated: !!bs.deprecated, description: bs.description };
          continue;
        }
        const s = deref(p.schema) ?? (p.type ? p : {});
        params[p.name] = {
          in: p.in === 'formData' ? 'body' : p.in,
          form: p.in === 'formData',
          type: typeOf(s),
          types: typesOf(s),
          enum: s.enum ?? deref(s.items)?.enum,
          required: !!p.required,
          minimum: s.minimum,
          maximum: s.maximum,
          default: s.default,
          deprecated: !!p.deprecated,
          description: p.description,
        };
      }
      const content = deref(op.requestBody)?.content ?? {};
      const media = content['application/json'] ?? content['application/x-www-form-urlencoded'] ?? Object.values(content)[0];
      const form = !content['application/json'] && !!(content['application/x-www-form-urlencoded'] || content['multipart/form-data']);
      for (const [name, s] of Object.entries(bodyProperties(media?.schema, deref))) {
        if (params[name]) continue;
        params[name] = {
          in: 'body',
          form,
          type: typeOf(s),
          types: typesOf({ ...s, anyOf: s.anyOf?.map(deref), oneOf: s.oneOf?.map(deref) }),
          enum: s.enum ?? deref(s.items)?.enum,
          required: !!s._required,
          minimum: s.minimum,
          maximum: s.maximum,
          default: s.default,
          deprecated: !!s.deprecated,
          description: s.description,
          readOnly: !!s.readOnly,
        };
      }
      ops.push({
        id: op.operationId ?? `${method} ${path}`,
        method: method.toUpperCase(),
        path,
        summary: op.summary ?? '',
        description: op.description ?? '',
        deprecated: !!op.deprecated,
        // OAuth scopes, where the spec lists them per operation (Jira: classic and granular scopes).
        scopes: (() => {
          const sc = [...(op.security ?? []).flatMap((x) => Object.values(x).flat()), ...(op['x-atlassian-oauth2-scopes'] ?? []).flatMap((x) => x.scopes ?? [])];
          return sc.length ? [...new Set(sc)] : null;
        })(),
        params,
        category: op['x-github']?.category,
        docs: op.externalDocs?.url,
      });
    }
  }
  return ops;
}

export function loadSpec(toolkit) {
  const src = SOURCES[toolkit];
  const doc = JSON.parse(fs.readFileSync(`${SPECS}/${src.file}`, 'utf8'));
  const ops = src.kind === 'discovery' ? fromDiscovery(doc) : fromOpenAPI(doc);
  // Older API versions some tools still call (Drive v2): ids get a version prefix so they stay unique.
  for (const f of src.also ?? []) {
    const old = JSON.parse(fs.readFileSync(`${SPECS}/${f}`, 'utf8'));
    for (const o of fromDiscovery(old)) ops.push({ ...o, id: `${old.version}:${o.id}`, path: `${old.servicePath ?? ''}${o.path}` });
  }
  return { ...src, version: doc.revision ?? doc.info?.version, ops };
}

if (process.argv[1]?.endsWith('specs.mjs')) {
  for (const tk of Object.keys(SOURCES)) {
    const s = loadSpec(tk);
    const nParams = s.ops.reduce((n, o) => n + Object.keys(o.params).length, 0);
    console.log(tk.padEnd(15), String(s.ops.length).padStart(5), 'ops', String(nParams).padStart(6), 'params', 'rev', s.version, s.ops.filter((o) => o.deprecated).length, 'deprecated');
  }
}
