'use client'
import { useEffect, useState } from 'react'
import { Bell, Download, FileText, Fingerprint, LockKeyhole, Moon, Sun, Trash2, Upload } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import ProfileSettingRow from '@/components/ProfileSettingRow'
import { backupJson, exportPdf, exportTxt, restoreJson } from '@/lib/backup'
import { biometricSupported, hashPin, registerBiometric, setUnlocked } from '@/lib/lock'
import { FONTS, appFontKey } from '@/lib/moods'
import { cx, signedUrl } from '@/lib/utils'

export default function SettingsPage() {
  const { user, profile, settings, reload } = useApp()
  const sb = createClient()
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [avatar, setAvatar] = useState<string | null>(null)
  const lockOn = !!(settings?.lock_enabled && settings.pin_hash)
  const autoLockTimeout = settings?.auto_lock_timeout ?? 'immediate'
  const reminderTime = settings?.reminder_time ?? '21:00'
  const selectedFont = appFontKey(settings?.font_family)
  const appFont = FONTS.find((font) => font.key === selectedFont)?.label ?? FONTS[0].label
  const displayName = profile?.username || user.email?.split('@')[0] || 'Your diary'
  const fallbackAvatar = (profile?.username || user.email || '?')[0].toUpperCase()

  useEffect(() => {
    let active = true
    setAvatar(null)
    signedUrl('avatars', profile?.avatar_path).then((url) => {
      if (active) setAvatar(url)
    })
    return () => { active = false }
  }, [profile?.avatar_path])

  const say = (m: string) => setMsg(m)
  const update = async (patch: Record<string, unknown>) => {
    const { error } = await sb.from('user_settings').update(patch).eq('user_id', user.id)
    if (error) return say(error.message)
    await reload()
  }

  async function setLock() {
    if (!/^\d{4,8}$/.test(pin)) return say('PIN must be 4–8 digits.')
    if (pin !== pin2) return say('PINs do not match.')
    const { hash, salt } = await hashPin(pin)
    await update({ lock_enabled: true, pin_hash: hash, pin_salt: salt }); setUnlocked(true)
    setPin(''); setPin2(''); say('Diary lock enabled.')
  }
  async function removeLock() {
    await update({ lock_enabled: false, pin_hash: null, pin_salt: null, biometric_credential_id: null }); say('Diary lock removed.')
  }
  async function enrollBio() {
    if (!(await biometricSupported())) return say('Biometrics are not available on this device or browser.')
    try {
      const id = await registerBiometric(user.id, user.email ?? 'diary')
      if (id) { await update({ biometric_credential_id: id }); say('Biometric unlock enabled on this device.') }
    } catch { say('Biometric setup was cancelled.') }
  }
  async function reminder(on: boolean) {
    if (on && 'Notification' in window && Notification.permission !== 'granted') {
      const permission = await Notification.requestPermission()
      if (permission !== 'granted') return say('Notifications are blocked in your browser settings.')
    }
    await update({ reminder_enabled: on })
  }
  async function restore(file?: File) {
    if (!file) return
    setBusy(true)
    try { say(`Restored ${await restoreJson(file, user.id)} entries.`) } catch (error) { say(error instanceof Error ? error.message : 'Could not restore this backup.') }
    setBusy(false)
  }
  async function deleteAccount() {
    if (prompt('This permanently deletes your account and all entries. Type DELETE to confirm.') !== 'DELETE') return
    for (const bucket of ['entry-images', 'entry-audio', 'avatars']) {
      const { data: top } = await sb.storage.from(bucket).list(user.id, { limit: 1000 })
      for (const file of top ?? []) {
        const { data: sub } = await sb.storage.from(bucket).list(`${user.id}/${file.name}`, { limit: 1000 })
        const paths = (sub ?? []).map((item) => `${user.id}/${file.name}/${item.name}`)
        await sb.storage.from(bucket).remove(paths.length ? paths : [`${user.id}/${file.name}`])
      }
    }
    const { error } = await sb.rpc('delete_my_account')
    if (error) return say(error.message)
    await sb.auth.signOut(); location.href = '/register'
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5 pb-8">
      <header className="text-center">
        <h1 className="font-display text-3xl font-semibold text-white">Settings</h1>
        <p className="muted mt-1">Manage your app preferences and data</p>
      </header>

      <section className="card flex flex-col items-center py-6 text-center">
        <div className="mb-3 h-28 w-28 overflow-hidden rounded-full border-2 border-lav-400 bg-ink-700 p-1 shadow-lg shadow-lav-500/20">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="" className="h-full w-full rounded-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center rounded-full bg-lav-500/20 text-4xl font-semibold text-lav-200">{fallbackAvatar}</span>
          )}
        </div>
        <h2 className="text-xl font-semibold text-white">{displayName}</h2>
        <p className="muted mt-1 text-sm">{user.email}</p>
      </section>

      <section className="card !p-2">
        <ProfileSettingRow icon={settings?.theme === 'light' ? Sun : Moon} title="Appearance" value={`${settings?.theme === 'light' ? 'Light' : 'Dark'} theme · ${appFont} app font`}>
          <div className="space-y-4">
            <div>
              <span className="label">Theme</span>
              <div className="flex gap-2">
                {['dark', 'light'].map((theme) => (
                  <button key={theme} type="button" aria-pressed={(settings?.theme ?? 'dark') === theme}
                    className={cx('btn-ghost capitalize', (settings?.theme ?? 'dark') === theme && '!border-lav-400 text-lav-300')}
                    onClick={() => update({ theme })}>{theme}</button>
                ))}
              </div>
            </div>
            <div>
              <span className="label">App font</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {FONTS.map((font) => (
                  <button key={font.key} type="button" aria-pressed={selectedFont === font.key} style={{ fontFamily: font.css }}
                    className={cx('btn-ghost', selectedFont === font.key && '!border-lav-400 text-lav-300')}
                    onClick={() => update({ font_family: font.key })}>{font.label}</button>
                ))}
              </div>
              <p className="muted mt-2 text-xs">Changes the app font and the default for new diary entries. Existing entries keep their selected font.</p>
            </div>
          </div>
        </ProfileSettingRow>
      </section>

      <section className="card !p-2">
        <ProfileSettingRow icon={LockKeyhole} title="Diary lock" value={lockOn ? `PIN lock enabled · ${autoLockTimeout === 'immediate' ? 'when app is left' : autoLockTimeout.replace('m', ' min')}` : 'PIN lock disabled'}>
          <div className="space-y-3">
            <p className="muted text-sm">Automatically locks the diary when you leave the app or after inactivity. In-app navigation does not lock it. This privacy screen supplements your login and database security rules.</p>
            {lockOn ? (
              <>
                <div>
                  <label htmlFor="auto-lock-timeout" className="label">Auto-lock</label>
                  <select id="auto-lock-timeout" className="input !w-auto" value={autoLockTimeout}
                    onChange={(e) => update({ auto_lock_timeout: e.target.value })}>
                    <option value="immediate">Immediately when you leave the app</option>
                    <option value="1m">After 1 minute of inactivity</option>
                    <option value="5m">After 5 minutes of inactivity</option>
                    <option value="15m">After 15 minutes of inactivity</option>
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className="btn-ghost" onClick={enrollBio}><Fingerprint size={16} /> {settings?.biometric_credential_id ? 'Re-enrol biometrics' : 'Enable biometric unlock'}</button>
                  <button type="button" className="btn-danger" onClick={removeLock}>Remove lock</button>
                </div>
              </>
            ) : (
              <div className="grid gap-2 sm:grid-cols-3">
                <input className="input" type="password" inputMode="numeric" placeholder="New PIN" maxLength={8} value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} />
                <input className="input" type="password" inputMode="numeric" placeholder="Confirm PIN" maxLength={8} value={pin2} onChange={(e) => setPin2(e.target.value.replace(/\D/g, ''))} />
                <button type="button" className="btn-primary" onClick={setLock}>Enable lock</button>
              </div>
            )}
          </div>
        </ProfileSettingRow>
      </section>

      <section className="card !p-2">
        <ProfileSettingRow icon={Bell} title="Daily reminder" value={`${settings?.reminder_enabled ? 'Enabled' : 'Disabled'} · ${reminderTime}`}>
          <div className="space-y-3">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!settings?.reminder_enabled} onChange={(e) => reminder(e.target.checked)} /> Remind me to write</label>
            <div>
              <label htmlFor="settings-reminder-time" className="label">Reminder time</label>
              <input id="settings-reminder-time" type="time" className="input !w-auto" value={reminderTime} onChange={(e) => update({ reminder_time: e.target.value })} />
            </div>
            <p className="muted text-xs">Reminders appear while Whispers of Night is open or installed and running in the background of your browser.</p>
          </div>
        </ProfileSettingRow>
      </section>

      <section className="card !p-2">
        <ProfileSettingRow icon={Download} title="Export & backup" value="Export diary entries or restore from a backup">
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button type="button" className="btn-ghost" onClick={exportPdf}><FileText size={16} /> Export PDF</button>
              <button type="button" className="btn-ghost" onClick={exportTxt}><FileText size={16} /> Export TXT</button>
              <button type="button" className="btn-ghost" onClick={backupJson}><Download size={16} /> Download backup (JSON)</button>
              <label className="btn-ghost cursor-pointer"><Upload size={16} /> {busy ? 'Restoring…' : 'Restore backup'}<input type="file" accept="application/json,.json" hidden disabled={busy} onChange={(e) => { void restore(e.currentTarget.files?.[0]); e.currentTarget.value = '' }} /></label>
            </div>
            <p className="muted text-xs">Backups contain decrypted text, moods, special moments, tags and styling in a local, unencrypted file. Store it somewhere private. Photos and voice notes are not included.</p>
          </div>
        </ProfileSettingRow>
      </section>

      <section id="danger-zone" className="card !p-2">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <span className="profile-setting-icon"><Trash2 size={19} /></span>
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-white">Danger zone</span>
            <span className="muted mt-0.5 block text-sm">Permanently delete your account and all data</span>
          </span>
          <button type="button" className="btn-danger" onClick={deleteAccount}><Trash2 size={16} /> Delete account</button>
        </div>
      </section>
      {msg && <p role="status" className="text-center text-sm text-lav-200">{msg}</p>}
    </div>
  )
}
