# schemeow =^.^=

*Composio tools, checked and fixed.* (The repo and CLI are still called `tool-conformance`.)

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

## Fix them

Finding broken tools is half the job. [`src/heal.mjs`](src/heal.mjs) rewrites a broken tool so Composio's SDK loads it and the AI accepts it, and lists every change. The SDK itself is the oracle: the healer converts the tool with each provider package, reads the error, fixes that spot, and repeats.

| | |
| --- | ---: |
| Tools that failed with ChatGPT in Part A | 2,200 |
| **Accepted by OpenAI after healing, checked live** | **2,188 (99.5%)** |
| Healed with exact fixes only (same arguments accepted as before) | 1,469 |

The fixes:
- lookahead regexes become proven-equivalent rewrites ([`src/rewrites.test.mjs`](src/rewrites.test.mjs) checks every string up to 7–8 characters), or move into the description;
- top-level `anyOf`/`oneOf`/`allOf`/`not` are merged into one object, with the combinations written out as sentences;
- dotted names become safe names;
- nested `$schema`, 64-bit bounds and named regex groups are removed;
- self-referencing schemas are cut at the back edge.

The 12 that are left: 3 tools too large for any model, 5 Klaviyo flow tools the SDK gives up normalizing, and 4 with unusual root shapes.

## Use it

```bash
npx github:Jeremyliu-621/tool-conformance check exa         # 65 tools checked: 15 broken (exit code 1)
npx github:Jeremyliu-621/tool-conformance heal exa --out fixed.json
npx github:Jeremyliu-621/tool-conformance drift GITHUB_SEARCH_REPOSITORIES
npx github:Jeremyliu-621/tool-conformance watch exa github --notify
```

With `COMPOSIO_API_KEY` set, tools come from Composio's API. Checks run offline against Composio's own conversion and the providers' rules; add `--live` to also ask the provider APIs.

**In an app:** one option on `tools.get`. Without it, `tools.get` throws for all of Exa. With it, all 65 Exa tools load and 15 are healed on the way.

```js
import { healSchema } from 'tool-conformance/modifier' // npm i github:Jeremyliu-621/tool-conformance
const tools = await composio.tools.get(userId, { toolkits: ['exa'] }, { modifySchema: healSchema })
```

**For agents:** `tool-conformance mcp` is an MCP server with `check_tools`, `heal_tools` and `tool_drift`, so an agent can check the tools it's about to use and get working definitions back.

```json
{ "mcpServers": { "tool-conformance": { "command": "npx", "args": ["github:Jeremyliu-621/tool-conformance", "mcp"], "env": { "COMPOSIO_API_KEY": "..." } } } }
```

**Watching:** `watch` re-checks toolkits, heals what newly broke, saves the healed definitions, and raises an alert only when it matters: a tool it can't heal, or a toolkit that `tools.get` would refuse to load. Alerts go to the console and `data/watch/alerts.jsonl`. With `--notify` they also go to `WATCH_WEBHOOK_URL`, but only when you add `--send`; without it this is a dry run.

## Part B: do the tools still match the vendor's API?

Part A checks whether the AI accepts a tool. Part B checks whether the tool still matches the API it calls. Vendors change their APIs, and a tool written last year can quietly offer values that no longer work, leave out ones that do, or ask for the wrong OAuth scope.

**Dashboard: https://tool-conformance.vercel.app/dashboard/drift**

I took the tools of 15 apps that publish a machine-readable spec: Gmail, Calendar, Drive, Sheets, Docs, Tasks, YouTube (Google discovery documents), GitHub, Stripe, Box, Jira, Trello, Discord and Twilio (OpenAPI), plus Slack, which is skipped because its spec is archived and dates from 2020. I paired each tool with the endpoint it wraps, then compared the two.

| | |
| --- | ---: |
| Tools paired with an endpoint and compared | 2,852 |
| Disagreements | 298, in 261 tools |
| High severity | 89 |
| Findings with a fix (a JSON Patch) that removes them when re-checked | 296 of 296 |

Some that are easy to check by hand:

- `GITHUB_SEARCH_REPOSITORIES` offers `sort=created`. GitHub has no such sort and ignores it without an error: the results come back in the same order as `sort=bogus`, which I checked live.
- `BOX_SEARCH_FOR_CONTENT` offers `content_types=tag`. Box calls it `tags`.
- `GMAIL_UPDATE_POP_SETTINGS` and `GMAIL_UPDATE_LANGUAGE_SETTINGS` list `https://mail.google.com/` as enough. Gmail's discovery document accepts only `gmail.settings.basic` for those methods.
- Five YouTube write tools (upload a video, create a playlist, subscribe) can be satisfied by `youtube.readonly` alone.
- Ten Stripe tools send arguments that newer Stripe API versions removed. I dated each one by diffing tagged releases of Stripe's spec: `STRIPE_CREATE_PAYMENT_INTENT.payment_method_types` was replaced by `allowed_payment_method_types` in 2026-09-30.endive, and `STRIPE_UPDATE_CUSTOMER.coupon` was gone by 2025-05-28.basil. These break only for accounts on those versions.
- 17 tools wrap endpoints the vendor marks deprecated. The GitHub Classroom tools say "Closed" in their own description and are still listed.

### How it works

1. **Specs** ([`partb/specs.mjs`](partb/specs.mjs)). Every spec becomes one list of operations with parameters, enums, required flags, deprecations and accepted OAuth scopes. Google's int64-as-string, OpenAPI `$ref`/`allOf`/`oneOf`, and Drive v2 alongside v3 are all handled.
2. **Matching** ([`partb/match.mjs`](partb/match.mjs)). A deterministic score combines parameter-name F1 (path parameters count double), name tokens, TF-IDF over descriptions, and whether the tool's verb agrees with the HTTP method. A confident score is accepted as is. Otherwise an LLM judge (gpt-5.4-mini) picks from the top five candidates or says none fits. Composite tools and tools for other APIs correctly get none.
3. **Checks** ([`partb/diff.mjs`](partb/diff.mjs)). Ten checks, each tied to one published fact: enum values, required arguments, types, OAuth scopes, deprecated endpoints and arguments, and MCP hints (`readOnlyHint` on a write, a DELETE without `destructiveHint`). Every finding carries both values and a link to the vendor's docs.

### How sure I am

I read the findings by hand ([`partb/labels.mjs`](partb/labels.mjs), every label has a reason). Then I measured the checker three ways:

| | Right | Wrong | Precision |
| --- | ---: | ---: | ---: |
| The 9 apps the rules were tuned on | 183 | 2 (+5 unclear) | 98.9% |
| **Box and Jira, held out, rules frozen** | **43** | **17** | **71.7%** |
| Box and Jira after fixing what the holdout exposed | 43 | 0 | 100% (no longer held out) |
| **Trello, Discord, Twilio, Slack: round 2, rules frozen again** | **56** | **57** | **49.6%** |
| Round 2 after fixing what it exposed | 56 | 1 | 98.2% |

The middle row is the honest number. I added Box and Jira after freezing the rules (the rules file's hash is in [`data/partb/frozen-rules.sha256`](data/partb/frozen-rules.sha256)) and labeled what came out before changing anything. The 17 wrong findings came from five patterns:
- file uploads;
- query strings, where `1` and `"1"` are the same;
- "either this or that" arguments;
- POST endpoints that only read;
- two bad matches.

Fixing those removed all 17 and none of the 43 right ones.

Round 2 ([`data/partb/frozen-rules-round2.sha256`](data/partb/frozen-rules-round2.sha256)) did worse, and taught more. Three causes:
- Slack's published spec is archived and last changed in 2020, so it flagged every modern Slack scope. A freshness gate now skips specs like that.
- Trello's tools use classic OAuth scopes while its spec lists Atlassian's granular ones. A check now detects, per app, when the tools and the spec use different scope systems.
- In form-encoded bodies every value travels as text.

So on first contact with apps it hasn't seen, the checker is right 50–70% of the time. Every round makes it better, and the numbers above are reported at the point each was measured.

**Recall** ([`partb/recall.mjs`](partb/recall.mjs)): I planted a known defect in ~150 correctly matched tools per check, for example an enum value that doesn't exist or a required argument made optional. The checker caught 866 of 868. That measures the checks themselves. It doesn't measure the matching, and it says nothing about kinds of drift no check looks for: response shapes, rate limits, or nesting deeper than one level.

**Matching**: 30 random pairs from the held-out apps were all correct. Bad matches still pile up among the findings: 2 of the 17 errors above came from them.

Not reported as findings: 565 tools that leave out arguments the API supports, and 123 arguments with no counterpart in the spec. Most of those are convenience arguments a wrapper adds on purpose, so they would be noise.

## Run it

```bash
npm install
# .env.local: COMPOSIO_API_KEY, OPENAI_API_KEY, ANTHROPIC_API_KEY, GEMINI_CHECK_API_KEY (or GOOGLE_GENERATIVE_AI_API_KEY)
node --env-file=.env.local src/fetch-catalog.mjs          # ~3 min
node --env-file=.env.local src/check.mjs anthropic        # ~13 min, free
node --env-file=.env.local src/check.mjs openai           # ~75 min, ~43M input tokens on gpt-5.4-nano
node --env-file=.env.local src/report.mjs anthropic openai
npm test                                                  # the regex rewrites

# Part B
node partb/fetch.mjs                  # vendor specs + the 11 toolkits from the catalog
node partb/match.mjs                  # pairs tools with endpoints; the judge needs OPENAI_API_KEY
node partb/diff.mjs && node partb/precision.mjs && node partb/recall.mjs
node partb/stripe-history.mjs && node partb/report.mjs && node partb/verify-fixes.mjs
node src/heal-check.mjs openai          # heal every Part A failure and re-check it live

cd web && npm install && npm run sync && npm run dev      # dashboard on :3470
```

`src/survey.mjs` counts which JSON Schema features the catalog uses ([`data/survey.json`](data/survey.json)). `src/check-sdk.mjs` lists every tool the SDK can't convert ([`data/sdk-throws.jsonl`](data/sdk-throws.jsonl)).

## Status

Snapshot of the catalog from December 19, 2026, checked with `@composio/core` 0.36.0. Vendor specs fetched the same day. Fixes for the Gemini names, and a write-up of the SDK crash, are being prepared for Composio's repo.

Independent project; not affiliated with Composio.
