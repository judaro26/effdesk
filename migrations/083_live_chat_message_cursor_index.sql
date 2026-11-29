-- 083_live_chat_message_cursor_index.sql
-- Visitor polling pages messages by the monotonically increasing message id.
-- The existing (org_id, conversation_id, created_at, id) index supports chronological
-- inbox/history reads, but cannot efficiently seek by id because created_at precedes id.
-- Keep the public poll's cursor predicate and ordering index-backed as chat histories grow.
create index if not exists chat_messages_org_conversation_id_cursor_idx
  on chat_messages (org_id, conversation_id, id);
