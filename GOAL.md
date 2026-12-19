# Goal

Check every tool in Composio's catalog against the LLM providers that have to accept it (OpenAI,
Anthropic, Gemini), measure how many break and why, and fix the biggest cause in Composio's
open-source SDK.

Background and the reasons behind this project: `../../composio-conformance-idea.md` (Part A).
This repo builds on strict-fuzz (`../strict-fuzz`), which already covers check 2 on generated
schemas.

## Facts so far

- The catalog has **147,707 tools in 2,582 toolkits** (`GET /api/v3/tools`, 2026-12-18). The
  brief guessed 1–2k. Every check has to scale to that size.
- The list endpoint returns each tool's `input_parameters` schema, `version`, `scopes`, `tags` and
  `is_deprecated`. That's enough for Part B later too.

## Checks

1. **Accepted.** Does each provider take the converted tool definition?
   - Send many tools per request. If a batch fails, split it in half until the failing tool is
     isolated.
   - Anthropic's token-count endpoint and Gemini's countTokens check definitions without
     generating anything. OpenAI needs a 1-token call.
2. **Same meaning.** Does Composio's provider conversion (strict mode, null stripping, Zod)
   keep the schema's meaning? Run strict-fuzz's audit across the real catalog.
3. **Used correctly.** On a sample of risky schemas, does a real model produce arguments that
   pass after cleanup?

## Done means

- [x] Full catalog downloaded and reproducible (`src/fetch-catalog.mjs`)
- [x] Shape survey (`src/survey.mjs` → `data/survey.json`): which JSON Schema features appear, and how often
- [ ] Check 1 on all three providers, with results cached so reruns are cheap
- [ ] Check 2 on the whole catalog
- [ ] Check 3 on a sample
- [ ] Report: headline numbers, failures grouped by cause, a minimal repro for each group
- [ ] One PR to ComposioHQ/composio fixing the largest group, with tests (owner approves before
      it is posted)

## Rules

- Read-only against Composio. Don't execute tools.
- Don't post issues or PRs, or contact anyone, without the owner's explicit go.
- Report false positives and anything that didn't work. Don't round numbers in our favor.
