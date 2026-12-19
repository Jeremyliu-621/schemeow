// Turn a raw catalog tool into exactly what Composio's SDK would send to a provider:
// the same case transform and default schema modifiers `composio.tools.get` applies, then the
// provider package's own wrapTool. No re-implementation, so a bug here is a bug in the SDK.

import { Composio } from '@composio/core';
import { GoogleProvider } from '@composio/google';
import { createHash } from 'node:crypto';

// No API key needed: we only call the local transform methods, never the network.
const composio = new Composio({ apiKey: 'offline', allowTracking: false });
const google = new GoogleProvider();

/** Raw API tool -> the SDK's Tool object (camelCase, default modifiers applied). */
export async function sdkTool(raw) {
  const t = composio.tools.transformToolCases(raw);
  const [modified] = await composio.tools.applyDefaultSchemaModifiers([t]);
  return modified;
}

export async function forGemini(raw) {
  return google.wrapTool(await sdkTool(raw));
}

export const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 16);
