import { test } from 'node:test';
import assert from 'node:assert/strict';
import { heal, safeName } from './heal.mjs';

const tool = (input_parameters, slug = 'DEMO_TOOL') => ({ slug, name: slug, description: 'demo', toolkit: { slug: 'demo', name: 'Demo', logo: '' }, input_parameters, output_parameters: { type: 'object', properties: {} }, tags: [], version: '1', available_versions: ['1'] });

test('a lookahead regex the SDK refuses is rewritten exactly when a proven rewrite exists', async () => {
  const h = await heal(tool({ type: 'object', properties: { id: { type: 'string', pattern: '^(?!\\.{1,2}$)[^/]+$' } } }));
  assert.equal(h.healed, true);
  assert.equal(h.fixes[0].kind, 'regex_rewritten');
  assert.equal(h.tool.input_parameters.properties.id.pattern, '^(?:[^/.][^/]*|\\.[^/.][^/]*|\\.\\.[^/]+)$');
});

test('an unknown refused regex moves into the description', async () => {
  const h = await heal(tool({ type: 'object', properties: { x: { type: 'string', pattern: '^(?=.*\\d)\\w+$', description: 'Code.' } } }));
  assert.equal(h.healed, true);
  assert.match(h.tool.input_parameters.properties.x.description, /Must match the regular expression/);
  assert.equal(h.tool.input_parameters.properties.x.pattern, undefined);
});

test('anyOf at the root merges; only names every branch requires stay required', async () => {
  const h = await heal(tool({ anyOf: [
    { type: 'object', properties: { a: { type: 'string' }, b: { type: 'string' } }, required: ['a', 'b'] },
    { type: 'object', properties: { a: { type: 'string' }, c: { type: 'string' } }, required: ['a', 'c'] },
  ] }));
  const s = h.tool.input_parameters;
  assert.equal(s.type, 'object');
  assert.equal(s.anyOf, undefined);
  assert.deepEqual(Object.keys(s.properties).sort(), ['a', 'b', 'c']);
  assert.deepEqual(s.required, ['a']);
  assert.match(s.description, /at least one of these combinations/);
});

test('allOf if/then rules become sentences', async () => {
  const h = await heal(tool({ type: 'object', properties: { op: { type: 'string' }, key: { type: 'string' } }, allOf: [{ if: { properties: { op: { const: 'get' } } }, then: { required: ['key'] } }] }));
  assert.match(h.tool.input_parameters.description, /When op is "get", also provide key/);
});

test('root not, named groups, huge bounds and nested $schema are fixed', async () => {
  const h = await heal(tool({ type: 'object', not: { required: ['a', 'b'] }, properties: {
    a: { type: 'string', pattern: '^(?<y>\\d{4})$' },
    b: { type: 'integer', maximum: 9223372036854775807 },
    c: { $schema: 'http://json-schema.org/draft-07/schema#', type: 'string' },
  } }));
  const s = h.tool.input_parameters;
  assert.equal(s.not, undefined);
  assert.match(s.description, /Don't provide a and b together/);
  assert.equal(s.properties.a.pattern, '^(?:\\d{4})$');
  assert.equal(s.properties.b.maximum, undefined);
  assert.equal(s.properties.c.$schema, undefined);
});

test('names become provider-safe', () => {
  assert.equal(safeName('BEATRA_MCP_BEATRA.ASSETS.UPLOAD'), 'BEATRA_MCP_BEATRA_ASSETS_UPLOAD');
  assert.equal(safeName('7SHIFTS_CREATE_EVENT', 'gemini'), '_7SHIFTS_CREATE_EVENT');
});

test('a healthy tool is left alone', async () => {
  const s = { type: 'object', properties: { q: { type: 'string' } }, required: ['q'] };
  const h = await heal(tool(s));
  assert.equal(h.healed, true);
  assert.equal(h.fixes.length, 0);
  assert.deepEqual(h.tool.input_parameters, s);
});
