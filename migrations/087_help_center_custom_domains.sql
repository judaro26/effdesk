-- 087_help_center_custom_domains.sql
-- A hostname is routable only after both the hostname and its Cloudflare TLS
-- certificate are active. Pending/unverified hostnames are never served.
create table if not exists help_custom_domains (
  id text primary key,
  org_id text not null references "organization"(id) on delete cascade,
  hostname text not null,
  status text not null default 'pending' check (status in ('pending','active','failed','disabled')),
  ssl_status text not null default 'pending' check (ssl_status in ('pending','active','failed')),
  cloudflare_hostname_id text,
  verification_errors jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  verified_at timestamptz,
  unique (org_id, hostname)
);
create unique index if not exists help_custom_domains_hostname_unique
  on help_custom_domains (lower(hostname));
create index if not exists help_custom_domains_org
  on help_custom_domains (org_id, created_at desc);

alter table help_custom_domains enable row level security;
alter table help_custom_domains force row level security;
drop policy if exists help_custom_domains_tenant on help_custom_domains;
create policy help_custom_domains_tenant on help_custom_domains
  using (org_id = current_setting('app.org_id', true))
  with check (org_id = current_setting('app.org_id', true));

-- The private portal resolver sets this transaction-local hostname only after
-- validating PORTAL_PROXY_SECRET. This SELECT branch can expose only that one
-- active hostname; all other operations remain tenant-scoped by the policy
-- above. The audit helper allowlists this exact expression.
drop policy if exists help_custom_domains_worker_read on help_custom_domains;
create policy help_custom_domains_worker_read on help_custom_domains
  for select using (
    org_id = current_setting('app.org_id', true)
    or (
      hostname = current_setting('app.portal_domain_hostname', true)
      and status = 'active'
      and ssl_status = 'active'
    )
  );
