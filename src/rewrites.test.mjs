import assert from 'node:assert/strict';
import { test } from 'node:test';
import { forGemini } from './convert.mjs';
import { REWRITES } from './rewrites.mjs';

function* strings(alpha, upTo) {
  yield '';
  for (let len = 1; len <= upTo; len++) {
    const idx = Array(len).fill(0);
    for (;;) {
      yield idx.map((i) => alpha[i]).join('');
      let k = len - 1;
      while (k >= 0 && ++idx[k] === alpha.length) idx[k--] = 0;
      if (k < 0) break;
    }
  }
}

const tool = (pattern) => ({
  slug: 'X_TEST', name: 'x', description: 'x', version: '1',
  toolkit: { slug: 'x', name: 'X', logo: '' },
  input_parameters: { type: 'object', properties: { v: { type: 'string', pattern } } },
});

for (const r of REWRITES) {
  test(`same language: ${r.original}`, () => {
    const a = new RegExp(r.original), b = new RegExp(r.rewrite);
    for (const s of strings(r.alphabet, r.upTo)) assert.equal(b.test(s), a.test(s), JSON.stringify(s));
  });
  test(`SDK refuses the original and accepts the rewrite: ${r.original}`, async () => {
    await assert.rejects(forGemini(tool(r.original)));
    await forGemini(tool(r.rewrite));
  });
}
