// One adapter per provider: how Composio's package converts a tool, and the cheapest API call
// that makes the provider validate tool definitions.
//   convert(raw) -> the schema exactly as the provider package would send it
//   send([{name, schema}]) -> { ok } | { ok: false, error, retry? }

import Anthropic from '@anthropic-ai/sdk';
import { AnthropicProvider } from '@composio/anthropic';
import { OpenAIProvider } from '@composio/core';
import { GoogleProvider } from '@composio/google';
import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';
import { sdkTool } from './convert.mjs';

const lazy = (make) => {
  let v;
  return () => (v ??= make());
};

const anthropic = lazy(() => new Anthropic({ maxRetries: 0 }));
const openai = lazy(() => new OpenAI({ maxRetries: 0 }));
const gemini = lazy(() => new GoogleGenAI({ apiKey: process.env.GEMINI_CHECK_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY, apiVersion: 'v1beta' }));

export const usage = { input: 0 };
const fail = (status, message) => ({ ok: false, error: message, retry: status === 429 || status === 529 || (status >= 500 && status < 600) || status === undefined });

export const PROVIDERS = {
  anthropic: {
    batch: 64,
    // count_tokens validates tool schemas and generates nothing: free.
    convert: async (raw) => new AnthropicProvider().wrapTool(await sdkTool(raw)).input_schema,
    async send(items) {
      try {
        await anthropic().messages.countTokens({
          model: process.env.ANTHROPIC_CHECK_MODEL ?? 'claude-haiku-5-5',
          messages: [{ role: 'user', content: 'ok' }],
          tools: items.map((x) => ({ name: x.name, input_schema: x.schema })),
        });
        return { ok: true };
      } catch (e) {
        return fail(e.status, String(e.error?.error?.message ?? e.message));
      }
    },
  },
  gemini: {
    batch: 64,
    // countTokens can't take tools on the Developer API; a 1-token generation can.
    convert: async (raw) => new GoogleProvider().wrapTool(await sdkTool(raw)).parametersJsonSchema,
    async send(items) {
      try {
        await gemini().models.generateContent({
          model: process.env.GEMINI_CHECK_MODEL ?? 'gemini-flash-lite-latest',
          contents: 'ok',
          config: { maxOutputTokens: 1, tools: [{ functionDeclarations: items.map((x) => ({ name: x.name, parametersJsonSchema: x.schema })) }] },
        });
        return { ok: true };
      } catch (e) {
        let msg = String(e.message);
        try {
          msg = JSON.parse(msg).error?.message ?? msg;
        } catch {}
        const status = e.status ?? Number(/"code":\s*(\d+)/.exec(String(e.message))?.[1]);
        if (/credits are depleted|prepayment|billing/i.test(msg) || (/quota/i.test(msg) && /day|daily|current quota/i.test(msg))) throw new Error(`Gemini daily quota exhausted: ${msg.slice(0, 160)}`);
        return fail(status, msg);
      }
    },
  },
  openai: {
    batch: 64, // OpenAI allows at most 128 tools per request
    // Validation happens before generation; max_tokens 1 keeps the cost to input tokens.
    convert: async (raw) => new OpenAIProvider().wrapTool(await sdkTool(raw)).function.parameters,
    async send(items) {
      try {
        const r = await openai().chat.completions.create({
          model: process.env.OPENAI_CHECK_MODEL ?? 'gpt-5.4-nano',
          max_completion_tokens: 16,
          messages: [{ role: 'user', content: 'ok' }],
          tools: items.map((x) => ({ type: 'function', function: { name: x.name, parameters: x.schema } })),
        });
        usage.input += r.usage?.prompt_tokens ?? 0;
        return { ok: true };
      } catch (e) {
        if (/no credits|insufficient_quota|billing/i.test(String(e.message))) throw new Error(`OpenAI account has no credits: ${String(e.message).slice(0, 120)}`);
        // A 400 about max tokens means the request was otherwise valid.
        if (e.status === 400 && /max_tokens|max_completion_tokens|output limit/i.test(String(e.message))) return { ok: true };
        return fail(e.status, String(e.error?.message ?? e.message));
      }
    },
  },
};
