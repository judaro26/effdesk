-- 084_agent_queue_view_favorites.sql
-- Personal favorites are scoped to an agent and workspace.
alter table agent_ticket_preferences
  add column if not exists favorites jsonb not null default '{"queues":[],"views":[]}'::jsonb;
