-- 092_platform_product_feedback.sql
-- Product feedback is platform-owned and deliberately separate from tenant CSAT.
create table if not exists platform_feedback (
  id bigserial primary key,
  kind text not null check (kind in ('bug','feature','idea')),
  title text not null check (char_length(title) between 4 and 160),
  body text not null check (char_length(body) between 10 and 10000),
  submitted_by text not null,
  github_issue_number integer,
  github_issue_url text not null default '',
  delivery_error text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists platform_feedback_created on platform_feedback (created_at desc);
