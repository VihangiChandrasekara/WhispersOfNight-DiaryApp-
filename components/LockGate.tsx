'use client'
import { useEffect, useState } from 'react'
import { Fingerprint, Lock } from 'lucide-react'
import { useApp } from '@/components/AppContext'
import { autoLockDelay, getLastActivity, hashPin, isUnlocked, recordLockActivity, setUnlocked, verifyBiometric } from '@/lib/lock'
import { clearActiveVault } from '@/lib/e2ee'

export default function LockGate({ children }: { children: React.ReactNode }) {
  const { settings } = useApp()
  const needsLock = !!(settings?.lock_enabled && settings.pin_hash)
  const delay = autoLockDelay(settings?.auto_lock_timeout)
  const [open, setOpen] = useState(false)
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    let unlocked = isUnlocked()
    if (unlocked && delay > 0) {
      const lastActivity = getLastActivity()
      if (lastActivity && Date.now() - lastActivity >= delay) {
        setUnlocked(false)
        unlocked = false
      }
    }
    setOpen(!needsLock || unlocked)
  }, [needsLock, delay])

  useEffect(() => {
    if (!needsLock || !open) return
    let timer: number | undefined

    const lock = () => {
      setUnlocked(false)
      clearActiveVault()
      setOpen(false)
      setPin('')
      setErr('')
    }

    const scheduleLock = () => {
      window.clearTimeout(timer)
      if (delay === 0) return
      const lastActivity = getLastActivity() ?? Date.now()
      const remaining = delay - (Date.now() - lastActivity)
      if (remaining <= 0) lock()
      else timer = window.setTimeout(lock, remaining)
    }

    const onActivity = () => {
      recordLockActivity()
      scheduleLock()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden' && delay === 0) lock()
      else scheduleLock()
    }

    scheduleLock()
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('pointerdown', onActivity)
    window.addEventListener('keydown', onActivity)
    window.addEventListener('touchstart', onActivity)

    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
      window.removeEventListener('touchstart', onActivity)
    }
  }, [needsLock, open, delay])

  async function tryPin(value: string) {
    if (!settings?.pin_hash || !settings.pin_salt) return
    const { hash } = await hashPin(value, settings.pin_salt)
    if (hash === settings.pin_hash) { setUnlocked(true); setOpen(true) }
    else { setErr('Wrong PIN'); setPin('') }
  }
  async function bio() {
    if (settings?.biometric_credential_id && (await verifyBiometric(settings.biometric_credential_id))) { setUnlocked(true); setOpen(true) }
    else setErr('Biometric check failed')
  }
  useEffect(() => {
    if (needsLock && !isUnlocked() && settings?.biometric_credential_id) bio()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [needsLock])

  if (open) return <>{children}</>
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[radial-gradient(ellipse_at_top,#312e81_0%,#10121f_60%)] p-4">
      <div className="card w-full max-w-xs text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-lav-500/20 text-lav-300"><Lock size={22} /></div>
        <h2 className="text-lg font-semibold text-white">Diary locked</h2>
        <p className="muted mb-4 text-sm">Enter your PIN to continue.</p>
        <input
          className="input text-center text-2xl tracking-[0.5em]" type="password" inputMode="numeric" maxLength={8} autoFocus value={pin}
          onChange={(e) => { const v = e.target.value.replace(/\D/g, ''); setPin(v); setErr(''); if (v.length >= 4 && v.length === 8) tryPin(v) }}
          onKeyDown={(e) => e.key === 'Enter' && pin.length >= 4 && tryPin(pin)}
        />
        {err && <p className="mt-2 text-sm text-red-400">{err}</p>}
        <button className="btn-primary mt-4 w-full" onClick={() => pin.length >= 4 && tryPin(pin)}>Unlock</button>
        {settings?.biometric_credential_id && <button className="btn-ghost mt-2 w-full" onClick={bio}><Fingerprint size={16} /> Use biometrics</button>}
      </div>
    </div>
  )
}
