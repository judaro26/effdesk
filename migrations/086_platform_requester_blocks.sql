-- 086_platform_requester_blocks.sql
create table if not exists platform_request_blocks (
 id bigserial primary key,
 kind text not null check (kind in ('email','domain','api_token')),
 value text not null,
 org_id text,
 token_id bigint,
 reason text not null,
 created_by text not null,
 created_at timestamptz not null default now(),
 expires_at timestamptz,
 revoked_at timestamptz,
 check ((kind='api_token' and org_id is not null and token_id is not null) or (kind in ('email','domain') and org_id is null and token_id is null))
);
create unique index if not exists platform_request_blocks_identity_active on platform_request_blocks(kind,value) where revoked_at is null and kind <> 'api_token';
create unique index if not exists platform_request_blocks_token_active on platform_request_blocks(org_id,token_id) where revoked_at is null and kind='api_token';
create index if not exists platform_request_blocks_expiry on platform_request_blocks(expires_at) where revoked_at is null;
