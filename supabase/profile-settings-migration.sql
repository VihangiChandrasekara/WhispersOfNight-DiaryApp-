-- Run once in Supabase SQL Editor when upgrading an existing database.
alter table public.profiles add column if not exists about_me text not null default '';
alter table public.profiles add column if not exists default_mood text not null default 'happy'
  check (default_mood in ('happy','excited','calm','grateful','neutral','tired','anxious','sad','angry'));
alter table public.profiles drop constraint if exists profiles_default_mood_check;
alter table public.profiles add constraint profiles_default_mood_check
  check (default_mood in ('happy','excited','calm','grateful','neutral','tired','anxious','sad','angry','confident','confused','surprised'));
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
alter table public.user_settings add column if not exists auto_lock_timeout text not null default 'immediate';
alter table public.user_settings drop constraint if exists user_settings_auto_lock_timeout_check;
update public.user_settings
set auto_lock_timeout = 'immediate'
where auto_lock_timeout is null or auto_lock_timeout not in ('immediate','1m','5m','15m');
alter table public.user_settings alter column auto_lock_timeout set default 'immediate';
alter table public.user_settings alter column auto_lock_timeout set not null;
alter table public.user_settings add constraint user_settings_auto_lock_timeout_check
  check (auto_lock_timeout in ('immediate','1m','5m','15m'));
alter table public.user_settings add column if not exists mood_sticker_pack text not null default 'emoji';
alter table public.user_settings drop constraint if exists user_settings_mood_sticker_pack_check;
update public.user_settings
set mood_sticker_pack = 'emoji'
where mood_sticker_pack is null or mood_sticker_pack not in ('journal','emoji','frog','unicorn','ghost');
alter table public.user_settings alter column mood_sticker_pack set default 'emoji';
alter table public.user_settings alter column mood_sticker_pack set not null;
alter table public.user_settings add constraint user_settings_mood_sticker_pack_check
  check (mood_sticker_pack in ('journal','emoji','frog','unicorn','ghost'));
