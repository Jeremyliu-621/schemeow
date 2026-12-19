// Hand labels for findings, with the reason. "real": the tool disagrees with the vendor's published
// contract in a way that can break or mislead a call. "fp": the checker is wrong. "unclear": the spec and
// reality may differ, and checking would take a live account.
// Keys are kind|tool|param, so they survive reruns that renumber findings.
export const LABELS = {
  // Scopes: Google's discovery documents list the scopes each method accepts.
  'scope_not_accepted|GMAIL_UPDATE_LANGUAGE_SETTINGS|': ['real', 'updateLanguage accepts only gmail.settings.basic; mail.google.com is not listed'],
  'scope_not_accepted|GMAIL_UPDATE_POP_SETTINGS|': ['real', 'updatePop accepts only gmail.settings.basic'],
  'scope_not_accepted|GOOGLEDRIVE_DOWNLOAD_FILE|': ['unclear', 'matched to files.download; the tool may call files.get?alt=media, which accepts the read-only scopes'],
  'scope_not_accepted|GOOGLEDRIVE_TRASH_FILE|': ['unclear', 'matched to v2 files.trash; a v3 files.update call would accept drive.metadata'],
  'scope_not_accepted|GOOGLEDRIVE_UNTRASH_FILE|': ['unclear', 'same as TRASH_FILE'],
  'scope_not_accepted|YOUTUBE_ADD_VIDEO_TO_PLAYLIST|': ['real', 'insert with only youtube.readonly gets 403'],
  'scope_not_accepted|YOUTUBE_CREATE_PLAYLIST|': ['real', 'insert with only youtube.readonly gets 403'],
  'scope_not_accepted|YOUTUBE_SUBSCRIBE_CHANNEL|': ['real', 'insert with only youtube.readonly gets 403'],
  'scope_not_accepted|YOUTUBE_UPDATE_CHANNEL|': ['real', 'update with only youtube.readonly gets 403'],
  'scope_not_accepted|YOUTUBE_UPLOAD_VIDEO|': ['real', 'videos.insert does not accept youtube.readonly'],
  'scope_not_accepted|YOUTUBE_UPDATE_VIDEO|': ['real', 'videos.update does not accept youtube.upload'],
  'scope_not_accepted|YOUTUBE_DELETE_COMMENT|': ['real', 'comments.delete lists only youtube.force-ssl'],
  'scope_not_accepted|YOUTUBE_LIST_CAPTION_TRACK|': ['real', 'captions.list lists force-ssl and youtubepartner only'],
  'scope_not_accepted|YOUTUBE_LIST_SUPER_CHAT_EVENTS|': ['real', 'superChatEvents.list does not list youtubepartner'],
  'scope_not_accepted|YOUTUBE_LIST_VIDEO_ABUSE_REPORT_REASONS|': ['real', 'not accepted: youtube.upload, youtubepartner'],
  // Enums
  'enum_invalid|GITHUB_LIST_REPOSITORIES_FOR_A_USER|type': ['real', '"public" is not a value; GitHub answers 200 and ignores it (checked live)'],
  'enum_invalid|GITHUB_SEARCH_CODE|sort': ['real', 'only "indexed" exists'],
  'enum_invalid|GITHUB_SEARCH_REPOSITORIES|sort': ['real', 'sort=created returns the same order as sort=bogus (checked live): silently ignored'],
  'enum_invalid|GITHUB_UPDATE_A_TEAM|privacy': ['real', 'teams are secret or closed'],
  'enum_invalid|GITHUB_UPDATE_CODE_SCANNING_DEFAULT_SETUP|runner_type': ['real', '"not_set" is a response value, not an input'],
  'enum_invalid|GITHUB_UPDATE_A_REPOSITORY|visibility': ['unclear', 'enterprise orgs have internal repos; the spec lists public/private only'],
  'enum_invalid|STRIPE_CREATE_FILE|purpose': ['real', 'finance_report_run, selfie, sigma_scheduled_query… are purposes Stripe sets, not ones you can upload'],
  'enum_missing|GOOGLECALENDAR_FIND_EVENT|event_types': ['real', 'fromGmail events cannot be selected'],
  'enum_missing|YOUTUBE_SEARCH_YOU_TUBE|eventType': ['real', '"none" missing'],
  'enum_missing|GITHUB_CREATE_A_REPOSITORY_RULESET|target': ['real', 'push rulesets cannot be created'],
  'enum_missing|GITHUB_UPDATE_A_REPOSITORY_RULESET|target': ['real', 'push rulesets cannot be targeted'],
  'enum_missing|GITHUB_FIND_PULL_REQUESTS|sort': ['real', 'per-reaction sorts missing (minor)'],
  'enum_missing|GITHUB_LIST_REPOSITORY_COLLABORATORS|permission': ['real', '"moderate" missing'],
  'enum_missing|GITHUB_UPDATE_AN_ISSUE|state_reason': ['real', 'cannot close an issue as duplicate'],
  'enum_missing|GITHUB_UPDATE_A_CODE_SCANNING_ALERT|dismissed_reason': ['real', '"mitigated" missing'],
  'enum_missing|GITHUB_UPDATE_A_REPOSITORY_INVITATION|permissions': ['real', '"moderate" missing'],
  'enum_missing|GITHUB_UPDATE_CODE_SCANNING_DEFAULT_SETUP|languages': ['real', '"actions" missing'],
  'enum_missing|STRIPE_CREATE_FILE|purpose': ['real', 'terminal_wifi_* purposes missing'],
  'enum_missing|STRIPE_LIST_TERMINAL_READERS|device_type': ['real', 'newer reader types missing'],
  'enum_missing|STRIPE_UPDATE_SUBSCRIPTION|payment_behavior': ['real', 'default_incomplete missing'],
  'enum_missing|STRIPE_UPDATE_SUBSCRIPTION_SCHEDULE|end_behavior': ['real', 'none/renew missing'],
  // Types
  'type_mismatch|STRIPE_CREATE_BILLING_METER_EVENT|timestamp': ['fp', 'tool uses the v2 meter events API (ISO string); matched to v1'],
  'type_mismatch|STRIPE_CREATE_CUSTOMER_BANK_ACCOUNT|source': ['unclear', 'Stripe takes a token string; older versions also took a hash'],
  'type_mismatch|STRIPE_CREATE_FILE|file': ['fp', 'multipart upload; Composio handles the file object'],
  'type_mismatch|STRIPE_POST_CUSTOMERS_CUSTOMER_SUBS_SUB_EXPOSED_ID|billing_cycle_anchor': ['real', 'updates accept "now"/"unchanged", never a timestamp'],
  'type_mismatch|STRIPE_POST_SUBSCRIPTIONS_SUBSCRIPTION_EXPOSED_ID|billing_cycle_anchor': ['real', 'updates never accepted a timestamp'],
  'type_mismatch|STRIPE_UPDATE_SUBSCRIPTION|billing_cycle_anchor': ['real', 'updates never accepted a timestamp'],
  // Required
  'required_missing|GOOGLEDRIVE_WATCH_CHANGES|page_token': ['real', 'changes.watch requires pageToken'],
  'required_missing|GITHUB_CREATE_A_SNAPSHOT_OF_DEPENDENCIES_FOR_A_REPOSITORY|job__id': ['real', 'job is required; the tool makes it optional'],
  'required_missing|GITHUB_CREATE_OR_UPDATE_A_REPOSITORY_SECRET|key_id': ['real', 'required by GitHub'],
  'required_missing|GITHUB_CREATE_OR_UPDATE_A_REPOSITORY_SECRET|encrypted_value': ['real', 'required by GitHub'],
  'required_missing|GITHUB_REMOVE_APP_ACCESS_RESTRICTIONS|apps': ['real', 'body apps is required'],
  'required_missing|GITHUB_UPDATE_BRANCH_PROTECTION|enforce_admins': ['fp', 'the tool sends null for unset fields, which GitHub accepts'],
  'required_missing|STRIPE_PROCESS_SETUP_INTENT|allow_redisplay': ['real', 'required in the current API'],
  // Hints
  'readonly_but_writes|STRIPE_CREATE_REPORT_RUN|': ['real', 'creates a report run'],
};
// Held-out toolkits (Box, Jira), labeled once against the frozen rules (data/partb/frozen-rules.sha256)
// before any rule was changed for them.
Object.assign(LABELS, {
  'required_missing|BOX_CREATE_COLLABORATION|item__id': ['real', 'Box requires item; the tool leaves it optional'],
  'required_missing|BOX_CREATE_COLLABORATION|accessible__by__id': ['fp', 'either the id or accessible_by_login, as the tool says'],
  'required_missing|BOX_CREATE_COMMENT|message': ['fp', 'message or tagged_message; Box accepts either'],
  'required_missing|BOX_ASSIGN_RETENTION_POLICY|assign__to__id': ['fp', 'omitted for enterprise-wide policies, per Box docs'],
  'required_missing|BOX_ASSIGN_TASK|assign__to__id': ['fp', 'id or login'],
  'required_missing|BOX_CREATE_WEB_LINK|parent__id': ['real', 'Box requires parent'],
  'required_missing|BOX_CREATE_FOLDER_LOCK|folder__id': ['real', 'Box requires folder'],
  'required_missing|BOX_CREATE_TASK|item__id': ['real', 'Box requires item'],
  'required_missing|BOX_START_WORKFLOW|flow__id': ['real', 'Box requires flow'],
  'required_missing|BOX_START_WORKFLOW|folder__id': ['real', 'Box requires folder'],
  'required_missing|BOX_UPDATE_ALL_BOX_SKILL_CARDS_ON_FILE|file__id': ['real', 'Box requires file'],
  'type_mismatch|BOX_ADD_OR_UPDATE_USER_AVATAR|pic': ['fp', 'multipart file'],
  'type_mismatch|BOX_UPLOAD_FILE|file': ['fp', 'multipart file'],
  'type_mismatch|BOX_UPLOAD_FILE_VERSION|file': ['fp', 'multipart file'],
  'type_mismatch|JIRA_DELETE_ISSUE|delete_subtasks': ['fp', 'query string: true and "true" are sent the same'],
  'type_mismatch|JIRA_LIST_ASSIGNABLE_USERS|action_descriptor_id': ['fp', 'query string'],
  'type_mismatch|JIRA_LIST_CUSTOM_FIELD_CONTEXT_OPTIONS|option_id': ['fp', 'query string'],
  'enum_missing|BOX_ASSIGN_LEGAL_HOLD_POLICY|assign__to__type': ['real', 'metadata_template missing'],
  'enum_missing|BOX_CREATE_WEBHOOK|triggers': ['real', 'SIGN_REQUEST.* triggers missing'],
  'enum_missing|BOX_UPDATE_WEBHOOK|triggers': ['real', 'SIGN_REQUEST.* triggers missing'],
  'enum_missing|BOX_LIST_EVENTS|event_type': ['real', 'newer event types missing'],
  'enum_missing|BOX_LIST_LEGAL_HOLD_POLICY_ASSIGNMENTS|assign_to_type': ['real', 'ownership, interactions, metadata_template missing'],
  'enum_missing|BOX_SEARCH_FOR_CONTENT|content_types': ['real', 'Box calls it "tags"'],
  'enum_invalid|BOX_SEARCH_FOR_CONTENT|content_types': ['real', 'the tool offers "tag"; Box accepts "tags"'],
  'enum_missing|JIRA_CREATE_PROJECT|project_type_key': ['real', 'customer_service missing'],
  'enum_missing|JIRA_SEARCH_DASHBOARDS|orderBy': ['real', 'favourite ordering missing'],
  'readonly_but_writes|BOX_QUERY_FILES_FOLDERS_BY_METADATA|': ['fp', 'POST .../execute_read only reads'],
  'readonly_but_writes|JIRA_EVALUATE_JIRA_EXPRESSION|': ['fp', 'evaluation only reads'],
  'readonly_but_writes|JIRA_FETCH_BULK_ISSUES|': ['fp', 'bulk fetch only reads'],
  'readonly_but_writes|JIRA_GET_PROJECT_WORKFLOW_SCHEMES|': ['fp', 'POST .../read only reads'],
  'scope_not_accepted|JIRA_BULK_CREATE_ISSUE|': ['fp', 'matcher error: paired with bulk set issue properties'],
  'scope_not_accepted|JIRA_GET_ISSUE_TYPE|': ['fp', 'matcher error: paired with issue type property keys'],
  'scope_not_accepted|JIRA_LIST_WEBHOOKS|': ['fp', 'nested all_of scope groups not parsed'],
});

// Round 2 (Trello, Discord, Twilio, Slack), labeled against the rules frozen in
// data/partb/frozen-rules-round2.sha256, before changing anything.
export const ROUND2 = (f) => {
  if (!['trello', 'discord', 'twilio', 'slack'].includes(f.toolkit)) return null;
  const k = `${f.kind}|${f.tool}|${f.param ?? ''}`;
  const specific = {
    'required_missing|SLACK_CREATE_CHANNEL|is_private': ['fp', 'matcher error: paired with admin.conversations.create'],
    'scope_not_accepted|SLACK_CREATE_CHANNEL|': ['fp', 'matcher error: paired with admin.conversations.create'],
    'required_missing|SLACK_CUSTOMIZE_URL_UNFURL|ts': ['unclear', 'chat.unfurl takes channel+ts or unfurl_id+source'],
    'required_missing|SLACK_CUSTOMIZE_URL_UNFURL|channel': ['unclear', 'chat.unfurl takes channel+ts or unfurl_id+source'],
    'scope_not_accepted|DISCORD_GET_OPENID_CONNECT_USERINFO|': ['real', '/oauth2/userinfo needs the openid scope'],
    'enum_invalid|TWILIO_NUMBERS_CREATE_VOICE_VERIFICATION|status_callback_method': ['real', 'Twilio accepts GET or POST'],
  };
  if (specific[k]) return specific[k];
  if (f.kind === 'scope_not_accepted' && f.toolkit === 'trello') return ['fp', 'Composio uses Trello classic OAuth scopes (read, write); the spec lists Atlassian granular scopes'];
  if (f.kind === 'scope_not_accepted' && f.toolkit === 'slack') return ['fp', "Slack's published spec (2019) predates the chat:write/files:write scopes"];
  if (f.kind === 'type_mismatch') return ['fp', 'form-encoded field: every value is sent as a string'];
  if (f.kind === 'required_missing' && f.toolkit === 'trello') return ['real', 'Trello marks it required'];
  if (f.kind === 'deprecated_endpoint') return ['real', 'vendor marks the operation deprecated'];
  return null;
};

// Whole kinds, labeled from a sample (see sampleOf): these follow directly from the spec.
export const SAMPLED = {
  deprecated_endpoint: ['real', 'vendor marks the operation deprecated; several tools say so in their own description yet stay listed'],
  deprecated_param: ['real', 'vendor marks the argument deprecated'],
  delete_not_destructive: ['real', 'MCP: destructiveHint means the tool may delete; these call DELETE'],
};
// Drive tools listing https://www.googleapis.com/auth/docs: not a Drive scope in v2 or v3.
export const defaultFor = (f) =>
  ROUND2(f) ??
  (f.kind === 'scope_not_accepted' && f.toolkit === 'googledrive' && f.tool_value?.includes('https://www.googleapis.com/auth/docs')
    ? ['real', 'auth/docs is not among the scopes Drive v2 or v3 accept']
    : SAMPLED[f.kind] ?? null);
