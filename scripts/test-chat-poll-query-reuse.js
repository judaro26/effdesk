// scripts/test-chat-poll-query-reuse.js
// Guard the current single-query visitor poll shape. Keep conversation resolution,
// assigned-agent details, message cursor, heartbeat, attachments and typing together
// so a future refactor cannot silently reintroduce sequential database round trips.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../src/chat.js', import.meta.url), 'utf8');
const poll = source.match(/export async function pollChat\([\s\S]*?\n\}/)?.[0] || '';

assert.ok(poll, 'visitor poll implementation should exist');
assert.equal((poll.match(/c\.query\(/g) || []).length, 1,
  'visitor polling should execute one SQL statement inside its tenant transaction');
assert.match(poll, /with target as materialized/,
  'poll should resolve its conversation once in a materialized target CTE');
assert.match(poll, /left join "user" u on u\.id=cc\.assignee_id/,
  'conversation resolution should include assigned-agent details');
assert.match(poll, /u\.name as assignee_name,u\.email as assignee_email/,
  'poll should return the agent display fields without a follow-up lookup');
assert.match(poll, /with candidates as \([\s\S]*?cc\.org_id=\$1 and cc\.chat_number=\$2[\s\S]*?union all[\s\S]*?legacy_ticket\.org_id=\$1 and legacy_ticket\.number=\$2[\s\S]*?union all[\s\S]*?cc\.org_id=\$1 and cc\.id=\$2[\s\S]*?\), target as materialized/,
  'conversation lookup should use separate tenant-scoped indexed branches for chat number, legacy ticket number, and row id');
assert.match(poll, /order by candidate\.priority/,
  'chat number must retain precedence over legacy ticket number, then row id');
assert.match(poll, /join chat_conversations cc on cc\.org_id=\$1 and cc\.id=candidate\.id/,
  'candidate ids must be revalidated against the active workspace before loading conversation data');
assert.match(poll, /heartbeat as \([\s\S]*?last_visitor_seen_at/,
  'poll should preserve the visitor-presence heartbeat');
assert.match(poll, /recent_messages as materialized/,
  'poll should fetch messages in the same SQL statement');
assert.match(poll, /cm\.id>\$3[\s\S]*?order by cm\.id limit 100/,
  'poll should retain its incremental message-id cursor and bounded page');
assert.match(poll, /from attachments a[\s\S]*?chat_message_id=rm\.id/,
  'poll should include message attachments');
assert.match(poll, /from chat_presence p[\s\S]*?agent_typing/,
  'poll should include agent typing state');
assert.doesNotMatch(poll, /select (?:name,email|email) from "user"/,
  'poll must not issue a redundant sequential agent lookup');

console.log('ok  visitor polling resolves tenant, agent, heartbeat, messages, attachments and typing in one SQL round trip');
