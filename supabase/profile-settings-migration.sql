-- Run once in Supabase SQL Editor when upgrading an existing database.
alter table public.profiles add column if not exists about_me text not null default '';
alter table public.profiles add column if not exists default_mood text not null default 'happy'
  check (default_mood in ('happy','excited','calm','grateful','neutral','tired','anxious','sad','angry'));
alter table public.profiles add column if not exists journaling_goal integer not null default 5
  check (journaling_goal between 1 and 7);
alter table public.user_settings add column if not exists font_family text default 'lora';
alter table public.user_settings drop constraint if exists user_settings_font_family_check;
update public.user_settings
set font_family = case font_family
  when 'serif' then 'lora'
  when 'sans' then 'poppins'
  when 'hand' then 'caveat'
  when 'mono' then 'special-elite'
  when 'lora' then 'lora'
  when 'playfair' then 'playfair'
  when 'caveat' then 'caveat'
  when 'dancing-script' then 'dancing-script'
  when 'poppins' then 'poppins'
  when 'special-elite' then 'special-elite'
  else 'lora'
end;
alter table public.user_settings alter column font_family set default 'lora';
alter table public.user_settings alter column font_family set not null;
alter table public.user_settings add constraint user_settings_font_family_check
  check (font_family in ('lora','playfair','caveat','dancing-script','poppins','special-elite'));
