-- 089_workspace_ticket_sidebar_layout.sql
-- One shared ticket-property layout per workspace.
create table if not exists workspace_ticket_sidebar_layout (
  org_id text primary key references "organization"(id) on delete cascade,
  fields jsonb not null default '["requester","assignee","priority","status","type","queue","client","tags","cc","followers","created","updated"]'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by text
);
alter table workspace_ticket_sidebar_layout enable row level security;
alter table workspace_ticket_sidebar_layout force row level security;
drop policy if exists workspace_ticket_sidebar_layout_tenant on workspace_ticket_sidebar_layout;
create policy workspace_ticket_sidebar_layout_tenant on workspace_ticket_sidebar_layout
  using (org_id = current_setting('app.org_id', true))
  with check (org_id = current_setting('app.org_id', true));
