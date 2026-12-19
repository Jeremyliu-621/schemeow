# tool-conformance

Checks every tool in Composio's catalog (about 148k) against the LLM providers that have to
accept it. Work in progress: see [GOAL.md](GOAL.md).

```bash
npm install
echo COMPOSIO_API_KEY=... > .env.local
node --env-file=.env.local src/fetch-catalog.mjs   # ~3 min, ~800 MB into data/raw (git-ignored)
node src/survey.mjs > data/survey.json             # which schema features appear, how often
```
