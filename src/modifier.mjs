// One line for developers: heal tools as Composio's SDK loads them.
//
//   import { healSchema } from 'tool-conformance/modifier'
//   const tools = await composio.tools.get(userId, { toolkits: ['exa'] }, { modifySchema: healSchema })
//
// Without it, one bad regex in one Exa tool makes tools.get throw for the whole toolkit.
// Healthy tools pass through unchanged. Every change is reported through `onFix` (default: silent).

import { heal } from './heal.mjs';

export function createHealSchema({ onFix = () => {} } = {}) {
  return async ({ toolSlug, schema }) => {
    // heal() works on the API's snake_case shape; the SDK hands modifiers its camelCase Tool.
    const raw = { ...schema, input_parameters: schema.inputParameters, output_parameters: schema.outputParameters, toolkit: schema.toolkit, slug: schema.slug ?? toolSlug };
    const h = await heal(raw);
    // Names are left alone here: execution looks tools up by slug. Providers rename at declaration.
    const fixes = h.fixes.filter((f) => f.kind !== 'name_made_safe');
    if (!fixes.length) return schema;
    onFix({ slug: toolSlug, fixes, healed: h.healed });
    return { ...schema, inputParameters: h.tool.input_parameters };
  };
}

export const healSchema = createHealSchema();
