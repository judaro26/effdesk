-- 085_tenant_data_deletion.sql
-- A deletion request is deliberately independent of the organization FK so its
-- minimal completion/cancellation record survives the organization cascade.
create table if not exists account_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  org_id text not null,
  org_slug text not null,
  requested_by text not null,
  requested_email text not null,
  requested_at timestamptz not null default now(),
  scheduled_for timestamptz not null,
  status text not null default 'requested'
    check (status in ('requested','processing','failed','completed','cancelled')),
  locked_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  last_error text,
  check ((status = 'processing') = (locked_at is not null)),
  check ((status = 'completed') = (completed_at is not null)),
  check ((status = 'cancelled') = (cancelled_at is not null))
);
create index if not exists account_deletion_due
  on account_deletion_requests (scheduled_for, requested_at)
  where status in ('requested','failed');
create unique index if not exists account_deletion_one_active_per_org
  on account_deletion_requests (org_id)
  where status in ('requested','processing','failed');
