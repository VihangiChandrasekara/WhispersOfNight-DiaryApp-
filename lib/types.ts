export type Entry = {
  id: string
  user_id: string
  title: string
  content: string
  mood: string | null
  entry_date: string
  is_draft: boolean
  is_favourite: boolean
  font: string | null
  background: string | null
  stickers: string[] | null
  audio_path: string | null
  created_at: string
  updated_at: string
}
export type Tag = { id: string; user_id: string; name: string }
export type EntryImage = { id: string; entry_id: string; image_path: string }
export type Settings = {
  user_id: string
  theme: string | null
  lock_enabled: boolean | null
  pin_hash: string | null
  pin_salt: string | null
  auto_lock_timeout: string | null
  biometric_credential_id: string | null
  reminder_enabled: boolean | null
  reminder_time: string | null
  font_family: string | null
  mood_sticker_pack: string | null
  sticker_size?: string | null
  e2ee_enabled: boolean
  e2ee_salt: string | null
  e2ee_prf_salt: string | null
  e2ee_passphrase_iv: string | null
  e2ee_passphrase_wrapped_key: string | null
  e2ee_recovery_iv: string | null
  e2ee_recovery_wrapped_key: string | null
}
export type Profile = {
  id: string
  username: string | null
  email: string | null
  avatar_path: string | null
  about_me: string
  default_mood: string
  journaling_goal: number
}
