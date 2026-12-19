// Download the vendor specs and cut the Part B toolkits out of the catalog.
//   node partb/fetch.mjs     (needs data/raw/tools.jsonl from src/fetch-catalog.mjs)
import fs from 'node:fs';
import { tools } from '../src/catalog.mjs';
import { SOURCES } from './specs.mjs';

const D = 'https://www.googleapis.com/discovery/v1/apis';
const URLS = {
  'google-gmail.json': `${D}/gmail/v1/rest`,
  'google-calendar.json': `${D}/calendar/v3/rest`,
  'google-drive.json': `${D}/drive/v3/rest`,
  'google-drive-v2.json': `${D}/drive/v2/rest`,
  'google-sheets.json': `${D}/sheets/v4/rest`,
  'google-docs.json': `${D}/docs/v1/rest`,
  'google-tasks.json': `${D}/tasks/v1/rest`,
  'google-youtube.json': `${D}/youtube/v3/rest`,
  'github.json': 'https://raw.githubusercontent.com/github/rest-api-description/main/descriptions/api.github.com/api.github.com.json',
  'stripe.json': 'https://raw.githubusercontent.com/stripe/openapi/master/openapi/spec3.json',
  'box.json': 'https://raw.githubusercontent.com/box/box-openapi/main/openapi.json',
  'jira.json': 'https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json',
  'trello.json': 'https://developer.atlassian.com/cloud/trello/swagger.v3.json',
  'discord.json': 'https://raw.githubusercontent.com/discord/discord-api-spec/main/specs/openapi.json',
  'twilio.json': 'https://raw.githubusercontent.com/twilio/twilio-oai/main/spec/json/twilio_api_v2010.json',
  'slack.json': 'https://raw.githubusercontent.com/slackapi/slack-api-specs/master/web-api/slack_web_openapi_v2.json',
};
// Older Stripe releases, for dating removed arguments (partb/stripe-history.mjs).
for (const t of ['v2600', 'v2400', 'v2200', 'v2000', 'v1800', 'v1600', 'v1400', 'v1200'])
  URLS[`stripe-history/${t}.json`] = `https://raw.githubusercontent.com/stripe/openapi/${t}/openapi/spec3.json`;

fs.mkdirSync('data/partb/specs/stripe-history', { recursive: true });
for (const [file, url] of Object.entries(URLS)) {
  const out = `data/partb/specs/${file}`;
  if (fs.existsSync(out)) continue;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  console.log('fetched', file);
}

const want = new Set(Object.keys(SOURCES));
const lines = [];
for await (const t of tools()) if (want.has(t.toolkit?.slug ?? t.toolkit)) lines.push(JSON.stringify(t));
fs.writeFileSync('data/partb/tools.jsonl', lines.join('\n') + '\n');
console.log(`${lines.length} catalog tools in ${want.size} toolkits`);
