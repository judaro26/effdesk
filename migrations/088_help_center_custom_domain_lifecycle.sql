-- 088_help_center_custom_domain_lifecycle.sql
-- Persist the two independent Cloudflare validation flows so workspace admins
-- can complete DNS setup without exposing Cloudflare credentials.
alter table help_custom_domains
  add column if not exists cloudflare_status text not null default 'pending',
  add column if not exists cloudflare_ssl_status text not null default 'pending',
  add column if not exists ownership_verification jsonb not null default '{}'::jsonb,
  add column if not exists ssl_validation_records jsonb not null default '[]'::jsonb,
  add column if not exists last_checked_at timestamptz;

create unique index if not exists help_custom_domains_cloudflare_id_unique
  on help_custom_domains (cloudflare_hostname_id)
  where cloudflare_hostname_id is not null;
