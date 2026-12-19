// The real before/after schema text the landing page animates (from src/heal.mjs on catalog tools).
export const BAD =
  '{"type":"object","anyOf":[{"required":["file"]},{"required":["rawContent"]}],"name":"BEATRA_MCP_BEATRA.ASSETS.UPLOAD","pattern":"^(?!\\.{1,2}$)[A-Za-z0-9._:-]+$","maximum":18446744073709551615,"properties":{"$schema":"http://json-schema.org/draft-07/schema#","id":{"$ref":"#/$defs/Missing"}}}  ';
export const GOOD =
  '{"type":"object","required":["employeeId","category","fileName"],"name":"BEATRA_MCP_BEATRA_ASSETS_UPLOAD","pattern":"^(?:[A-Za-z0-9_:-][A-Za-z0-9._:-]*)$","maximum":9007199254740991,"properties":{"id":{"type":"string","minLength":1}}}  ';
export const GLITCH = '#%&@*/\\|<>?!~^=+;:';
export const BAD_RGB = [205, 86, 72];
export const GOOD_RGB = [46, 120, 70];
export const DRIFT_RGB = [196, 138, 40];
export const hash = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};
