// scripts/test-chat-poll-cursor-index.js
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const migration = readFileSync(new URL('../migrations/083_live_chat_message_cursor_index.sql', import.meta.url), 'utf8');
const source = readFileSync(new URL('../src/chat.js', import.meta.url), 'utf8');
const poll = source.match(/export async function pollChat\([\s\S]*?\n\}/)?.[0] || '';

assert.match(migration, /on chat_messages\s*\(org_id,\s*conversation_id,\s*id\)/i,
  'visitor cursor index must match tenant, conversation, and message-id ordering');
assert.match(poll, /cm\.org_id=\$1 and cm\.kind in \('requester','agent'\) and cm\.id>\$3/,
  'visitor poll must retain the tenant-scoped incremental message cursor');
assert.match(poll, /order by cm\.id limit 100/,
  'visitor poll must retain deterministic bounded id ordering');

console.log('ok  visitor poll message cursor has a matching tenant-scoped index');
