'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Bell, Camera, Check, ChevronRight, Clock3, FileText, LockKeyhole, LogOut, Pencil, Smile, Target, Trash2, UserRound } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import { MOODS, moodOf } from '@/lib/moods'
import { setUnlocked } from '@/lib/lock'
import { clearActiveVault } from '@/lib/e2ee'
import { signedUrl } from '@/lib/utils'
import MoodSticker from '@/components/MoodSticker'
import ProfileSettingRow from '@/components/ProfileSettingRow'

const ProfileRow = ProfileSettingRow

function formatWritingTime(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return time
  const period = hours >= 18 ? 'Evening' : hours >= 12 ? 'Afternoon' : 'Morning'
  const display = new Date(2000, 0, 1, hours, minutes).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
  return `${display} - ${period}`
}

export default function Profile() {
  const { user, profile, settings, reload } = useApp()
  const router = useRouter()
  const sb = createClient()
  const [name, setName] = useState(profile?.username ?? '')
  const [about, setAbout] = useState(profile?.about_me ?? '')
  const [defaultMood, setDefaultMood] = useState(profile?.default_mood ?? 'happy')
  const [goal, setGoal] = useState(profile?.journaling_goal ?? 5)
  const [reminderTime, setReminderTime] = useState(settings?.reminder_time ?? '21:00')
  const [avatar, setAvatar] = useState<string | null>(null)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [avatarBusy, setAvatarBusy] = useState(false)
  const [notificationBusy, setNotificationBusy] = useState(false)

  useEffect(() => {
    setName(profile?.username ?? '')
    setAbout(profile?.about_me ?? '')
    setDefaultMood(profile?.default_mood ?? 'happy')
    setGoal(profile?.journaling_goal ?? 5)
    setReminderTime(settings?.reminder_time ?? '21:00')
  }, [profile?.username, profile?.about_me, profile?.default_mood, profile?.journaling_goal, settings?.reminder_time])

  useEffect(() => {
    let active = true
    setAvatar(null)
    signedUrl('avatars', profile?.avatar_path).then((url) => {
      if (active) setAvatar(url)
    })
    return () => { active = false }
  }, [profile?.avatar_path])

  async function saveProfile() {
    if (!name.trim()) return setMessage('Diary nickname cannot be empty.')
    if (!Number.isInteger(goal) || goal < 1 || goal > 7) return setMessage('Choose a journaling goal from 1 to 7 days per week.')
    setSaving(true)
    setMessage('')
    try {
      const { error: profileError } = await sb.from('profiles').update({
        username: name.trim(),
        about_me: about.trim(),
        default_mood: defaultMood,
        journaling_goal: goal,
      }).eq('id', user.id)
      if (profileError) return setMessage(profileError.message)

      const { error: settingsError } = await sb.from('user_settings').update({ reminder_time: reminderTime }).eq('user_id', user.id)
      if (settingsError) {
        await reload()
        return setMessage(`Profile saved, but writing time could not be saved: ${settingsError.message}`)
      }
      await reload()
      setMessage('Profile preferences saved.')
    } finally {
      setSaving(false)
    }
  }

  async function uploadAvatar(file?: File) {
    if (!file) return
    if (!file.type.startsWith('image/') || file.size > 3 * 1024 * 1024) return setMessage('Choose an image under 3 MB.')
    setAvatarBusy(true)
    setMessage('')
    const path = `${user.id}/avatar-${Date.now()}`
    try {
      const { error: uploadError } = await sb.storage.from('avatars').upload(path, file)
      if (uploadError) return setMessage(uploadError.message)

      const { error: profileError } = await sb.from('profiles').update({ avatar_path: path }).eq('id', user.id)
      if (profileError) {
        await sb.storage.from('avatars').remove([path])
        return setMessage(profileError.message)
      }

      let uploadMessage = 'Profile picture updated.'
      if (profile?.avatar_path) {
        const { error: removeError } = await sb.storage.from('avatars').remove([profile.avatar_path])
        if (removeError) uploadMessage = `Profile picture updated, but the old picture could not be removed: ${removeError.message}`
      }
      await reload()
      setMessage(uploadMessage)
    } finally {
      setAvatarBusy(false)
    }
  }

  async function toggleNotifications() {
    const enabled = !settings?.reminder_enabled
    setNotificationBusy(true)
    setMessage('')
    try {
      if (enabled) {
        if (!('Notification' in window)) return setMessage('Browser notifications are not supported here.')
        if (Notification.permission !== 'granted' && await Notification.requestPermission() !== 'granted') {
          return setMessage('Notifications are blocked in your browser settings.')
        }
      }
      const { error } = await sb.from('user_settings').update({ reminder_enabled: enabled }).eq('user_id', user.id)
      if (error) return setMessage(error.message)
      await reload()
      setMessage(enabled ? 'Daily notifications enabled.' : 'Daily notifications disabled.')
    } finally {
      setNotificationBusy(false)
    }
  }

  async function changePassword() {
    if (password.length < 8) return setMessage('Password must be at least 8 characters.')
    if (password !== confirmPassword) return setMessage('Passwords do not match.')
    if (!window.confirm('Changing your account password makes the encrypted diary unrecoverable. Continue?')) return
    const { error } = await sb.auth.updateUser({ password })
    if (error) return setMessage(error.message)
    setPassword('')
    setConfirmPassword('')
    clearActiveVault(user.id)
    setUnlocked(false)
    const { error: signOutError } = await sb.auth.signOut()
    if (signOutError) {
      await reload()
      return setMessage(`Password changed, but sign-out failed: ${signOutError.message}`)
    }
    router.replace('/login')
    router.refresh()
  }

  async function logout() {
    const { error } = await sb.auth.signOut()
    if (error) return setMessage(error.message)
    setUnlocked(false)
    router.replace('/login')
    router.refresh()
  }

  const displayName = name.trim() || 'Add your diary nickname'
  const selectedMood = moodOf(defaultMood)
  const fallbackAvatar = (name || user.email || '?')[0].toUpperCase()

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-8">
      <header className="text-center">
        <h1 className="font-display text-3xl font-semibold text-white">Profile</h1>
        <p className="muted mt-1">Manage your account and preferences</p>
      </header>

      <section className="card flex flex-col items-center py-6 text-center">
        <div className="relative mb-3 h-28 w-28">
          <div className="h-full w-full overflow-hidden rounded-full border-2 border-lav-400 bg-ink-700 p-1 shadow-lg shadow-lav-500/20">
            {avatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatar} alt="" className="h-full w-full rounded-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center rounded-full bg-lav-500/20 text-4xl font-semibold text-lav-200">{fallbackAvatar}</span>
            )}
          </div>
          <label className="profile-camera absolute bottom-0 right-0 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-white" aria-label="Change profile picture">
            {avatarBusy ? <span className="text-xs">…</span> : <Camera size={18} />}
            <input type="file" accept="image/*" hidden disabled={avatarBusy} onChange={(e) => { void uploadAvatar(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} />
          </label>
        </div>
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-semibold text-white">{displayName}</h2>
          <Pencil size={16} className="text-lav-300" />
        </div>
        <p className="muted mt-1 text-sm">{user.email}</p>
      </section>

      <section className="card !p-2">
        <ProfileRow icon={UserRound} title="Diary Nickname" value={name || 'Set your nickname'}>
          <label htmlFor="profile-nickname" className="label">Diary nickname</label>
          <input id="profile-nickname" className="input" maxLength={50} value={name} onChange={(e) => setName(e.target.value)} />
        </ProfileRow>
        <ProfileRow icon={FileText} title="About Me" value={about || 'A little space for your thoughts and memories.'}>
          <label htmlFor="profile-about" className="label">About me</label>
          <textarea id="profile-about" className="input min-h-24 resize-y" maxLength={500} value={about} onChange={(e) => setAbout(e.target.value)} placeholder="A little about you..." />
        </ProfileRow>
      </section>

      <section className="card !p-2">
        <ProfileRow icon={Clock3} title="Preferred Writing Time" value={formatWritingTime(reminderTime)}>
          <label htmlFor="profile-writing-time" className="label">Preferred writing time</label>
          <input id="profile-writing-time" type="time" className="input" value={reminderTime} onChange={(e) => setReminderTime(e.target.value)} />
          <p className="muted mt-2 text-xs">This time is also used for your daily reminder.</p>
        </ProfileRow>
        <ProfileRow icon={Smile} title="Default Mood" value={<><MoodSticker mood={defaultMood} size={20} />{selectedMood?.label ?? 'Happy'}</>}>
          <label htmlFor="profile-default-mood" className="label">Default mood</label>
          <div className="relative">
            <MoodSticker mood={defaultMood} size={28} className="absolute left-2 top-1/2 z-10 -translate-y-1/2" />
            <select id="profile-default-mood" className="input !pl-11" value={defaultMood} onChange={(e) => setDefaultMood(e.target.value)}>
              {MOODS.map((mood) => <option key={mood.key} value={mood.key}>{mood.label}</option>)}
            </select>
          </div>
        </ProfileRow>
        <ProfileRow icon={Target} title="Personal Journaling Goal" value={`Write ${goal} ${goal === 1 ? 'day' : 'days'} a week`}>
          <label htmlFor="profile-journaling-goal" className="label">Days per week</label>
          <select id="profile-journaling-goal" className="input" value={goal} onChange={(e) => setGoal(Number(e.target.value))}>
            {[1, 2, 3, 4, 5, 6, 7].map((days) => <option key={days} value={days}>{days} {days === 1 ? 'day' : 'days'} a week</option>)}
          </select>
        </ProfileRow>
        <button type="button" className="btn-primary m-2 w-[calc(100%-1rem)]" onClick={saveProfile} disabled={saving}>
          <Check size={16} /> {saving ? 'Saving…' : 'Save profile settings'}
        </button>
      </section>

      <section className="card !p-2">
        <div className="flex items-center gap-3 p-3">
          <span className="profile-setting-icon"><Bell size={19} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-white">Notifications</span>
            <span className="muted mt-0.5 block text-sm">Enable notifications for daily reminders</span>
          </span>
          <button type="button" role="switch" aria-label="Enable daily notifications" aria-checked={!!settings?.reminder_enabled} disabled={notificationBusy} onClick={toggleNotifications}
            className={`profile-switch ${settings?.reminder_enabled ? 'profile-switch-on' : ''}`}>
            <span />
          </button>
        </div>
        <ProfileRow icon={LockKeyhole} title="Change Password" value="Update your account password">
          <div className="space-y-3">
            <p className="muted text-xs">Changing your password makes your existing encrypted diary unreadable. There is no recovery key.</p>
            <input className="input" type="password" autoComplete="new-password" placeholder="New password (min 8 characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
            <input className="input" type="password" autoComplete="new-password" placeholder="Confirm new password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
            <button type="button" className="btn-primary" onClick={changePassword}>Update password</button>
          </div>
        </ProfileRow>
        <button type="button" onClick={logout} className="profile-setting-summary w-full text-left">
          <span className="profile-setting-icon"><LogOut size={19} /></span>
          <span className="min-w-0 flex-1"><span className="block font-medium text-white">Log Out</span><span className="muted mt-0.5 block text-sm">Sign out from your account</span></span>
          <ChevronRight className="shrink-0 text-lav-300" size={20} />
        </button>
      </section>

      <Link href="/settings#danger-zone" className="profile-delete card flex items-center gap-3 !border-pink-500/60 !bg-pink-950/20 !p-4 text-pink-400 transition hover:!bg-pink-950/35">
        <Trash2 size={21} />
        <span className="min-w-0 flex-1"><span className="block font-semibold">Delete Account</span><span className="mt-0.5 block text-sm">Permanently delete your account</span></span>
        <ChevronRight size={20} />
      </Link>

      {message && <p role="status" className="text-center text-sm text-lav-200">{message}</p>}
    </div>
  )
}
