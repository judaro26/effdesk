-- 091_csat_workspace_settings.sql
-- Per-workspace survey timing and optional invitation copy.
alter table org_settings
  add column if not exists csat_delay_hours integer not null default 0,
  add column if not exists csat_message text not null default '';
alter table org_settings
  drop constraint if exists org_settings_csat_delay_hours_check;
alter table org_settings
  add constraint org_settings_csat_delay_hours_check check (csat_delay_hours in (0, 24, 72));
alter table org_settings
  drop constraint if exists org_settings_csat_message_length_check;
alter table org_settings
  add constraint org_settings_csat_message_length_check check (char_length(csat_message) <= 500);
