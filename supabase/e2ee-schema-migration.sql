-- Preparation only: this adds encrypted storage columns but does not encrypt
-- existing rows. Do not run until the client-side E2EE migration is complete.
alter table public.user_settings add column if not exists e2ee_enabled boolean not null default false;
alter table public.user_settings add column if not exists e2ee_salt text;
alter table public.user_settings add column if not exists e2ee_passphrase_iv text;
alter table public.user_settings add column if not exists e2ee_passphrase_wrapped_key text;
alter table public.user_settings add column if not exists e2ee_recovery_iv text;
alter table public.user_settings add column if not exists e2ee_recovery_wrapped_key text;

alter table public.diary_entries add column if not exists encrypted_payload text;
alter table public.diary_entries add column if not exists e2ee_version integer;
alter table public.daily_moods add column if not exists encrypted_payload text;
alter table public.daily_moods add column if not exists e2ee_version integer;
alter table public.daily_moods drop constraint if exists daily_moods_user_id_mood_date_key;
alter table public.special_moments add column if not exists encrypted_payload text;
alter table public.special_moments add column if not exists e2ee_version integer;
