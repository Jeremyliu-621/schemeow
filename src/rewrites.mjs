// Lookaround-free rewrites of the catalog patterns that @composio/core refuses to compile.
// Each rewrite runs on RE2 (linear time), so the SDK accepts it without a maxLength.
// `alphabet` is the character set the equivalence test enumerates exhaustively (src/rewrites.test.mjs):
// every string over it up to `upTo` characters must match the original iff it matches the rewrite.

export const REWRITES = [
  {
    // "a path segment, but not . or .." -- the guard on 1,185 id parameters
    original: '^(?!\\.{1,2}$)[^/]+$',
    rewrite: '^(?:[^/.][^/]*|\\.[^/.][^/]*|\\.\\.[^/]+)$',
    alphabet: ['.', '/', 'a', ' '],
    upTo: 8,
  },
  {
    // a decimal number with at least one digit
    original: '^(?!^[-+.]*$)[+-]?0*\\d*\\.?\\d*$',
    rewrite: '^[+-]?(?:\\d+\\.?\\d*|\\.\\d+)$',
    alphabet: ['+', '-', '.', '0', '7', 'x'],
    upTo: 7,
  },
  {
    // an email address: local part has no leading dot and no "..", ends in [A-Za-z0-9_+-]
    original: "^(?!\\.)(?!.*\\.\\.)([A-Za-z0-9_'+\\-\\.]*)[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$",
    rewrite: "^(?:[A-Za-z0-9_'+\\-]+\\.)*[A-Za-z0-9_'+\\-]*[A-Za-z0-9_+-]@([A-Za-z0-9][A-Za-z0-9\\-]*\\.)+[A-Za-z]{2,}$",
    alphabet: ['a', '.', "'", '@', '-', '1'],
    upTo: 8,
  },
  {
    // non-empty, no leading dot, no slash or whitespace
    original: '^(?!\\.)(?![\\s\\S]*[/\\s])[\\s\\S]+$',
    rewrite: '^[^./\\s][^/\\s]*$',
    alphabet: ['.', '/', ' ', '\n', 'a'],
    upTo: 7,
  },
  {
    original: '^(?!\\.{1,2}$)[A-Za-z0-9._:-]+$',
    rewrite: '^(?:[A-Za-z0-9_:-][A-Za-z0-9._:-]*|\\.[A-Za-z0-9_:-][A-Za-z0-9._:-]*|\\.\\.[A-Za-z0-9._:-]+)$',
    alphabet: ['.', 'a', ':', '/'],
    upTo: 8,
  },
  {
    // `$(?![\s\S])` is just `$` without the m flag
    original: '^itm_[a-z2-7]+$(?![\\s\\S])',
    rewrite: '^itm_[a-z2-7]+$',
    alphabet: ['i', 't', 'm', '_', 'a', '2', '\n'],
    upTo: 7,
  },
];
