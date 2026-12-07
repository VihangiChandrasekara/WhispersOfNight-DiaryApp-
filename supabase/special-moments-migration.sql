-- Run in Supabase SQL Editor to add calendar moments and reminders.
create table if not exists public.special_moments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  moment_date date not null,
  repeats_yearly boolean not null default false,
  reminder_days_before integer check (reminder_days_before in (0, 1, 7)),
  created_at timestamptz not null default now()
);

create index if not exists special_moments_user_date
  on public.special_moments(user_id, moment_date);

alter table public.special_moments enable row level security;

drop policy if exists "own special moments" on public.special_moments;
create policy "own special moments" on public.special_moments
  for all using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
