-- Whispers of Night schema. Run in Supabase SQL editor.
create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text,
  email text,
  avatar_path text,
  about_me text not null default '',
  default_mood text not null default 'happy' check (default_mood in ('happy','excited','calm','grateful','neutral','tired','anxious','sad','angry','confident','confused','surprised')),
  journaling_goal integer not null default 5 check (journaling_goal between 1 and 7),
  created_at timestamptz default now()
);

alter table public.profiles add column if not exists about_me text not null default '';
alter table public.profiles add column if not exists default_mood text not null default 'happy'
  check (default_mood in ('happy','excited','calm','grateful','neutral','tired','anxious','sad','angry','confident','confused','surprised'));
alter table public.profiles add column if not exists journaling_goal integer not null default 5
  check (journaling_goal between 1 and 7);

create table if not exists public.diary_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '',
  content text not null default '',
  mood text,
  entry_date date not null default current_date,
  is_draft boolean not null default false,
  is_favourite boolean not null default false,
  font text default 'lora',
  background text default 'night',
  stickers text[] default '{}',
  audio_path text,
  encrypted_payload text,
  e2ee_version integer,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);
create index if not exists diary_entries_user_date on public.diary_entries(user_id, entry_date desc);
create index if not exists diary_entries_search on public.diary_entries
  using gin (to_tsvector('simple', coalesce(title,'') || ' ' || coalesce(content,'')));

create table if not exists public.entry_images (
  id uuid primary key default gen_random_uuid(),
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  image_path text not null,
  created_at timestamptz default now()
);

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  unique (user_id, name)
);

create table if not exists public.entry_tags (
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  tag_id uuid not null references public.tags(id) on delete cascade,
  primary key (entry_id, tag_id)
);

create table if not exists public.favourites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null references public.diary_entries(id) on delete cascade,
  unique (user_id, entry_id)
);

create table if not exists public.daily_moods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  mood text not null,
  mood_date date not null,
  note text,
  encrypted_payload text,
  e2ee_version integer
);

create table if not exists public.special_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  moment_date date not null,
  repeats_yearly boolean not null default false,
  reminder_days_before integer check (reminder_days_before in (0, 1, 7)),
  encrypted_payload text,
  e2ee_version integer,
  created_at timestamptz not null default now()
);
create index if not exists special_moments_user_date on public.special_moments(user_id, moment_date);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text default 'night',
  lock_enabled boolean default false,
  pin_hash text,
  pin_salt text,
  auto_lock_timeout text not null default 'immediate'
    check (auto_lock_timeout in ('immediate','1m','5m','15m')),
  mood_sticker_pack text not null default 'emoji'
    check (mood_sticker_pack in ('journal','emoji','frog','unicorn','ghost')),
  e2ee_enabled boolean not null default false,
  e2ee_salt text,
  e2ee_prf_salt text,
  e2ee_passphrase_iv text,
  e2ee_passphrase_wrapped_key text,
  e2ee_recovery_iv text,
  e2ee_recovery_wrapped_key text,
  biometric_credential_id text,
  reminder_enabled boolean default false,
  reminder_time text default '21:00',
  font_family text not null default 'lora'
    check (font_family in ('lora','playfair','caveat','dancing-script','poppins','special-elite'))
);
alter table public.user_settings add column if not exists font_family text not null default 'lora'
  check (font_family in ('lora','playfair','caveat','dancing-script','poppins','special-elite'));
alter table public.user_settings add column if not exists auto_lock_timeout text not null default 'immediate'
  check (auto_lock_timeout in ('immediate','1m','5m','15m'));
alter table public.user_settings add column if not exists mood_sticker_pack text not null default 'emoji'
  check (mood_sticker_pack in ('journal','emoji','frog','unicorn','ghost'));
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
alter table public.diary_entries add column if not exists encrypted_payload text;
alter table public.diary_entries add column if not exists e2ee_version integer;
alter table public.daily_moods add column if not exists encrypted_payload text;
alter table public.daily_moods add column if not exists e2ee_version integer;
alter table public.special_moments add column if not exists encrypted_payload text;
alter table public.special_moments add column if not exists e2ee_version integer;

-- Row Level Security: every user only sees their own rows
alter table public.profiles enable row level security;
alter table public.diary_entries enable row level security;
alter table public.entry_images enable row level security;
alter table public.tags enable row level security;
alter table public.entry_tags enable row level security;
alter table public.favourites enable row level security;
alter table public.daily_moods enable row level security;
alter table public.special_moments enable row level security;
alter table public.user_settings enable row level security;
alter table public.e2ee_device_keys enable row level security;

create policy "own profile" on public.profiles for all using (auth.uid() = id) with check (auth.uid() = id);
create policy "own entries" on public.diary_entries for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own images" on public.entry_images for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own tags" on public.tags for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own favourites" on public.favourites for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own moods" on public.daily_moods for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own special moments" on public.special_moments;
create policy "own special moments" on public.special_moments for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own settings" on public.user_settings for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own e2ee device keys" on public.e2ee_device_keys for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own entry_tags" on public.entry_tags for all
  using (exists (select 1 from public.diary_entries e where e.id = entry_id and e.user_id = auth.uid()))
  with check (
    exists (select 1 from public.diary_entries e where e.id = entry_id and e.user_id = auth.uid())
    and exists (select 1 from public.tags t where t.id = tag_id and t.user_id = auth.uid())
  );

-- Keep updated_at fresh
create or replace function public.touch_updated_at() returns trigger as $$
begin new.updated_at = now(); return new; end; $$ language plpgsql;
drop trigger if exists diary_touch on public.diary_entries;
create trigger diary_touch before update on public.diary_entries
  for each row execute function public.touch_updated_at();

-- Create profile + settings on sign-up
create or replace function public.handle_new_user() returns trigger as $$
begin
  insert into public.profiles (id, email, username)
    values (new.id, new.email, coalesce(new.raw_user_meta_data->>'username', split_part(new.email,'@',1)));
  insert into public.user_settings (user_id) values (new.id);
  return new;
end; $$ language plpgsql security definer set search_path = public;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Account deletion (called from Settings). Cascades to all user data.
create or replace function public.delete_my_account() returns void as $$
begin delete from auth.users where id = auth.uid(); end;
$$ language plpgsql security definer set search_path = public;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- Private storage buckets; files live under <user_id>/...
insert into storage.buckets (id, name, public) values
  ('entry-images','entry-images', false),
  ('entry-audio','entry-audio', false),
  ('avatars','avatars', false)
on conflict (id) do nothing;

create policy "own files read" on storage.objects for select
  using (bucket_id in ('entry-images','entry-audio','avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files insert" on storage.objects for insert
  with check (bucket_id in ('entry-images','entry-audio','avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files update" on storage.objects for update
  using (bucket_id in ('entry-images','entry-audio','avatars') and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own files delete" on storage.objects for delete
  using (bucket_id in ('entry-images','entry-audio','avatars') and (storage.foldername(name))[1] = auth.uid()::text);
