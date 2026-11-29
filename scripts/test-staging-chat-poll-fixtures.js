// Regression guard for the staging visitor-poll diagnostic fixtures.
import fs from 'node:fs';
import assert from 'node:assert/strict';

const seed = fs.readFileSync(new URL('./seed-staging.js', import.meta.url), 'utf8');
const diagnostic = fs.readFileSync(new URL('./explain-chat-poll-staging.js', import.meta.url), 'utf8');

assert.match(seed, /for \(let slot = 1; slot <= 3; slot\+\+\)/,
  'staging seed must provision all three exact benchmark slots');
assert.match(seed, /stg-visitor-\$\{orgId\}-benchmark-\$\{slot\}/,
  'benchmark fixture visitor keys must match the diagnostic slot format');
assert.match(seed, /insert into chat_messages \(org_id,conversation_id,kind,author_id,author_name,body,created_at\)/,
  'benchmark fixtures must include realistic requester/agent messages');
assert.match(seed, /with_messages >= 4/,
  'staging seed must verify message history on every benchmark fixture');
assert.match(diagnostic, /messageCount < 4/,
  'query-plan diagnostic must refuse an unpopulated fixture');
assert.match(diagnostic, /Comparative plan: explicit prioritized lookup/,
  'query-plan diagnostic must compare the explicit prioritized lookup');
assert.match(diagnostic, /candidate\.priority/,
  'comparative lookup must preserve identifier precedence');

console.log('Staging chat poll fixtures: all regression checks passed.');
