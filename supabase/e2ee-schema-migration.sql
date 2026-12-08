-- Schema preparation only: this does not encrypt existing rows. Back up first.
-- Run before enabling E2EE; the deployed client encrypts existing rows in-browser.
alter table public.user_settings add column if not exists e2ee_enabled boolean not null default false;
alter table public.user_settings add column if not exists e2ee_salt text;
alter table public.user_settings add column if not exists e2ee_prf_salt text;
alter table public.user_settings add column if not exists e2ee_passphrase_iv text;
alter table public.user_settings add column if not exists e2ee_passphrase_wrapped_key text;
alter table public.user_settings add column if not exists e2ee_recovery_iv text;
alter table public.user_settings add column if not exists e2ee_recovery_wrapped_key text;

create table if not exists public.e2ee_device_keys (
  user_id uuid not null references auth.users(id) on delete cascade,
  credential_id text not null,
  iv text not null,
  wrapped_key text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, credential_id)
);
alter table public.e2ee_device_keys enable row level security;
drop policy if exists "own e2ee device keys" on public.e2ee_device_keys;
create policy "own e2ee device keys" on public.e2ee_device_keys for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

alter table public.diary_entries add column if not exists encrypted_payload text;
alter table public.diary_entries add column if not exists e2ee_version integer;
alter table public.daily_moods add column if not exists encrypted_payload text;
alter table public.daily_moods add column if not exists e2ee_version integer;
alter table public.daily_moods drop constraint if exists daily_moods_user_id_mood_date_key;
alter table public.special_moments add column if not exists encrypted_payload text;
alter table public.special_moments add column if not exists e2ee_version integer;
