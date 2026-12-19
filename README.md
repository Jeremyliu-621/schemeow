# tool-conformance

Do Composio's tools actually work with the AI you hand them to?

I took every tool in [Composio](https://composio.dev)'s catalog (147,724 tools from 2,586 apps), loaded each one through Composio's own SDK exactly as a developer would, and sent the result to OpenAI and Anthropic to see whether they accept it.

**Dashboard: https://tool-conformance.vercel.app**

## Results

| | ChatGPT (OpenAI) | Claude (Anthropic) | Gemini |
| --- | ---: | ---: | --- |
| Tools that don't work | **2,200** (1.49%) | **2,137** (1.45%) | partial, see below |
| Composio's SDK crashes before sending | 1,497 | 1,503 | |
| The AI refuses the tool's inputs | 593 + 61 | 585 | |
| The AI refuses the tool's name | 52 | 52 | |

Gmail, GitHub, Slack, Notion and HubSpot all pass. The failures are in the long tail: Procore (every Procore app), SAP S/4HANA, Exa, Firecrawl, Beatra and about 145 others.

### 1. Composio's SDK crashes while loading the tool (≈1,500 tools, 95 apps)

Some parameters carry a regex with a lookahead and no `maxLength`. The SDK's linear-time regex policy refuses to run it, and instead of skipping the one rule it throws. `tools.get(user, { toolkits: ['exa'] })` fails for **every** Exa tool, not just the bad one. The Python SDK (0.37.0) does the same.

```
InvalidPatternError: Invalid pattern regular expression "^(?!\.{1,2}$)[A-Za-z0-9._:-]+$" at properties.id: native fallback requires maxLength at most 1000
```

One pattern, `^(?!\.{1,2}$)[^/]+$`, accounts for 1,185 of these. [`src/rewrites.mjs`](src/rewrites.mjs) has lookaround-free rewrites of the six most common patterns. They cover 1,349 of the 1,439 regex failures, and [`src/rewrites.test.mjs`](src/rewrites.test.mjs) checks that each one matches exactly the same strings as the original (exhaustively, up to 7–8 characters) and that the SDK accepts it.

### 2. The AI refuses the tool's inputs (≈590 tools)

Both OpenAI and Anthropic require a tool's parameters to be a plain object. About 590 tools are an `anyOf`/`oneOf` at the top level, and Composio's adapters pass them through unchanged. OpenAI also refuses 42 tools with a number too large, 13 with `\p{…}` regex classes, and 3 tools that are bigger than the model's context window on their own.

### 3. The AI refuses the tool's name (52 tools, plus 406 on Gemini)

OpenAI and Anthropic don't allow dots in a function name (`BEATRA_MCP_BEATRA.ASSETS.UPLOAD`). Gemini doesn't allow a name that starts with a digit, which rules out 406 tools in 9 apps (`0CODEKIT_*`, `7SHIFTS_*`, …). Composio already names the 1Password tools `_1PASSWORD_*` for this reason; newer apps didn't follow that convention.

### Gemini

The Gemini run stopped at about 40% of the catalog when the prepaid credits ran out. In that part, 47 schemas were refused, mostly with Gemini's generic `Request contains an invalid argument.` The digit-name problem above was measured separately against Gemini's naming rule.

## How it works

1. **Download the catalog.** [`src/fetch-catalog.mjs`](src/fetch-catalog.mjs) pages through `GET /api/v3/tools` (about 800 MB, git-ignored).
2. **Convert like a developer would.** [`src/convert.mjs`](src/convert.mjs) runs each tool through `@composio/core`'s schema handling, then [`src/providers.mjs`](src/providers.mjs) applies the matching provider package's `wrapTool` (`OpenAIProvider`, `@composio/anthropic`, `@composio/google`). A throw at this step is a failure.
3. **Ask each API to accept it.** [`src/check.mjs`](src/check.mjs) sends 64 tools per request: Anthropic's free `count_tokens` endpoint, and OpenAI and Gemini completions capped at a few output tokens. A refused batch is split in half until the one bad tool is alone. Identical schemas are checked once (141k unique), and results are cached, so a rerun resumes.
4. **Check names separately.** Batches use placeholder names, so [`src/report.mjs`](src/report.mjs) checks each slug against each API's published naming rule and joins everything back onto the 147,724 tools.

No tool was ever executed, and nothing ran against anyone's account.

## Run it

```bash
npm install
# .env.local: COMPOSIO_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_CHECK_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY)
node --env-file=.env.local src/fetch-catalog.mjs          # ~3 min
node --env-file=.env.local src/check.mjs anthropic        # ~13 min, free
node --env-file=.env.local src/check.mjs openai           # ~75 min, ~43M input tokens on gpt-5.4-nano
node --env-file=.env.local src/report.mjs anthropic openai
npm test                                                  # the regex rewrites

cd web && npm install && npm run sync && npm run dev      # dashboard on :3470
```

`src/survey.mjs` counts which JSON Schema features the catalog uses ([`data/survey.json`](data/survey.json)). `src/check-sdk.mjs` lists every tool the SDK can't convert ([`data/sdk-throws.jsonl`](data/sdk-throws.jsonl)).

## Status

Snapshot of the catalog from December 19, 2026, checked with `@composio/core` 0.36.0. Fixes for the Gemini names, and a write-up of the SDK crash, are being prepared for Composio's repo.

Independent project; not affiliated with Composio.
