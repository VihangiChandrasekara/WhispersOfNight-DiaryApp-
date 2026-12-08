'use client'
import { useEffect, useMemo, useState } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import {
  clearActiveVault,
  createVault,
  getActiveVault,
  isVaultUnlocked,
  recoverVault,
  rewrapVaultPassphrase,
  setActiveVault,
  unlockVault,
  type NewVault,
  type VaultKeyEnvelope,
} from '@/lib/e2ee'
import { migrateExistingData } from '@/lib/e2ee-data'

type Mode = 'checking' | 'setup' | 'recovery-key' | 'unlock' | 'recover' | 'migrating' | 'open'

function envelopeFrom(settings: Record<string, unknown>): VaultKeyEnvelope {
  return {
    salt: String(settings.e2ee_salt ?? ''),
    passphrase_iv: String(settings.e2ee_passphrase_iv ?? ''),
    passphrase_wrapped_key: String(settings.e2ee_passphrase_wrapped_key ?? ''),
    recovery_iv: String(settings.e2ee_recovery_iv ?? ''),
    recovery_wrapped_key: String(settings.e2ee_recovery_wrapped_key ?? ''),
  }
}

function RecoveryKeyCard({ value }: { value: string }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }
  function download() {
    const url = URL.createObjectURL(new Blob([`Whispers of Night recovery key\n\n${value}\n\nKeep this private and offline. Anyone with this key and access to your account can unlock the encrypted diary.\n`], { type: 'text/plain' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'whispers-of-night-recovery-key.txt'
    link.click()
    URL.revokeObjectURL(url)
  }
  return (
    <div className="space-y-2 rounded-xl border border-lav-400/40 bg-lav-500/10 p-3 text-center">
      <p className="select-all break-all font-mono text-lg tracking-wider text-white">{value}</p>
      <div className="flex justify-center gap-2">
        <button type="button" className="btn-ghost" onClick={() => void copy()}>{copied ? 'Copied' : 'Copy key'}</button>
        <button type="button" className="btn-ghost" onClick={download}>Download key</button>
      </div>
    </div>
  )
}

export default function EncryptionGate({ children }: { children: React.ReactNode }) {
  const { user, settings, reload } = useApp()
  const [mode, setMode] = useState<Mode>('checking')
  const [passphrase, setPassphrase] = useState('')
  const [confirmPassphrase, setConfirmPassphrase] = useState('')
  const [recoveryInput, setRecoveryInput] = useState('')
  const [pendingVault, setPendingVault] = useState<NewVault | null>(null)
  const [recoveryKey, setRecoveryKey] = useState('')
  const [savedRecovery, setSavedRecovery] = useState(false)
  const [busy, setBusy] = useState(false)
  const [unlockedKey, setUnlockedKey] = useState<CryptoKey | null>(null)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')

  const settingsRecord = settings as (typeof settings & Record<string, unknown>) | null
  const supportsE2eeSchema = !!settingsRecord && 'e2ee_enabled' in settingsRecord
  const envelope = useMemo(() => envelopeFrom(settingsRecord ?? {}), [settingsRecord])

  useEffect(() => {
    if (!settingsRecord) return
    if (!supportsE2eeSchema || !settingsRecord.e2ee_enabled) {
      setMode('setup')
      return
    }
    if (isVaultUnlocked(user.id)) {
      setUnlockedKey(getActiveVault(user.id))
      setMode('migrating')
      return
    }
    clearActiveVault()
    setMode('unlock')
  }, [settingsRecord, supportsE2eeSchema, user.id])

  async function migrateAndOpen(key: CryptoKey) {
    setMode('migrating')
    setError('')
    try {
      await migrateExistingData(user.id, key, (done, total) => setProgress(`${done} / ${total}`))
      setMode('open')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Encryption migration failed. Your diary is still locked.')
    }
  }

  async function createVaultForSetup() {
    setError('')
    if (passphrase.length < 12) {
      setError('Use a separate encryption passphrase with at least 12 characters.')
      return
    }
    if (passphrase !== confirmPassphrase) {
      setError('The passphrases do not match.')
      return
    }
    setBusy(true)
    try {
      const vault = await createVault(passphrase)
      setPendingVault(vault)
      setRecoveryKey(vault.recoveryKey)
      setPassphrase('')
      setConfirmPassphrase('')
      setMode('recovery-key')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create encryption keys.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmRecoverySaved() {
    if (!pendingVault || !savedRecovery) return
    setBusy(true)
    setError('')
    const { error: saveError } = await createClient().from('user_settings').update({
      e2ee_enabled: true,
      e2ee_salt: pendingVault.salt,
      e2ee_passphrase_iv: pendingVault.passphraseIv,
      e2ee_passphrase_wrapped_key: pendingVault.passphraseWrappedKey,
      e2ee_recovery_iv: pendingVault.recoveryIv,
      e2ee_recovery_wrapped_key: pendingVault.recoveryWrappedKey,
    }).eq('user_id', user.id)
    if (saveError) {
      setError(`Could not save encryption setup. No entries were changed. ${saveError.message}`)
      setBusy(false)
      return
    }
    setActiveVault(user.id, pendingVault.key)
    setUnlockedKey(pendingVault.key)
    setPendingVault(null)
    setRecoveryKey('')
    await reload()
    setBusy(false)
    await migrateAndOpen(pendingVault.key)
  }

  async function unlock(passphraseValue: string) {
    setBusy(true)
    setError('')
    try {
      const key = await unlockVault(passphraseValue, envelope)
      setActiveVault(user.id, key)
      setUnlockedKey(key)
      setPassphrase('')
      setRecoveryInput('')
      await migrateAndOpen(key)
    } catch {
      setError('Could not unlock the diary. Check the passphrase or use the recovery key.')
    } finally {
      setBusy(false)
    }
  }

  async function recover() {
    if (passphrase.length < 12 || passphrase !== confirmPassphrase) {
      setError(passphrase.length < 12 ? 'Use a new passphrase with at least 12 characters.' : 'The passphrases do not match.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const next = await rewrapVaultPassphrase(recoveryInput, passphrase, envelope)
      const restored = await recoverVault(recoveryInput, envelope)
      const { error: saveError } = await createClient().from('user_settings').update({
        e2ee_salt: next.salt,
        e2ee_passphrase_iv: next.passphraseIv,
        e2ee_passphrase_wrapped_key: next.passphraseWrappedKey,
      }).eq('user_id', user.id)
      if (saveError) throw new Error(saveError.message)
      setActiveVault(user.id, restored)
      setUnlockedKey(restored)
      await reload()
      setPassphrase('')
      setConfirmPassphrase('')
      setRecoveryInput('')
      await migrateAndOpen(restored)
    } catch (cause) {
      setError(cause instanceof Error ? `Recovery failed: ${cause.message}` : 'Recovery failed. Verify the recovery key and try again.')
    } finally {
      setBusy(false)
    }
  }

  if (mode === 'open') return <>{children}</>
  if (mode === 'checking') return <div className="flex min-h-screen items-center justify-center text-slate-400">Preparing encrypted diary…</div>

  const heading = mode === 'setup'
    ? 'Set up diary encryption'
    : mode === 'recovery-key'
      ? 'Save your recovery key'
      : mode === 'unlock'
        ? 'Unlock your encrypted diary'
        : mode === 'recover'
          ? 'Recover your encryption passphrase'
          : 'Encrypting your diary'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0e0924] p-4">
      <section className="card my-auto w-full max-w-md space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lav-500/20 text-lav-300">
          {mode === 'setup' || mode === 'recovery-key' ? <ShieldCheck size={22} /> : <KeyRound size={22} />}
        </div>
        <h1 className="text-center text-lg font-semibold text-white">{heading}</h1>
        {mode === 'setup' && !supportsE2eeSchema && (
          <p role="alert" className="text-sm text-amber-200">Encryption database setup is missing. Do not continue; apply the E2EE SQL migration only after deploying this client implementation.</p>
        )}
        {mode === 'setup' && supportsE2eeSchema && (
          <>
            <p className="muted text-center text-sm">Choose a separate passphrase. Your diary entries, moods, special moments, photos, and voice notes will be encrypted in this browser before upload.</p>
            <p className="muted text-center text-xs">Profile details, account email, profile photo, and app preferences are stored separately and are not end-to-end encrypted.</p>
            <p className="muted text-center text-xs">Older Supabase backups may retain plaintext until they expire. Downloaded app backups are also unencrypted and must be kept private.</p>
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void createVaultForSetup() }}>
              <input className="input" type="password" autoComplete="new-password" minLength={12} required placeholder="Encryption passphrase (12+ characters)" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} />
              <input className="input" type="password" autoComplete="new-password" minLength={12} required placeholder="Confirm encryption passphrase" value={confirmPassphrase} onChange={(event) => setConfirmPassphrase(event.target.value)} />
              {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating keys…' : 'Create encrypted diary'}</button>
            </form>
            <p className="muted text-xs">If you lose both your passphrase and recovery key, no one can recover the encrypted data.</p>
          </>
        )}
        {mode === 'recovery-key' && (
          <>
            <p className="muted text-center text-sm">Save this recovery key somewhere safe and private. It is shown only once and can unlock your diary if you forget the passphrase.</p>
            <RecoveryKeyCard value={recoveryKey} />
            <label className="flex items-start gap-2 text-sm text-slate-200"><input type="checkbox" className="mt-1" checked={savedRecovery} onChange={(event) => setSavedRecovery(event.target.checked)} /> I saved this key somewhere safe.</label>
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <button type="button" className="btn-primary w-full" disabled={!savedRecovery || busy} onClick={() => void confirmRecoverySaved()}>{busy ? 'Saving setup…' : 'Continue and encrypt my data'}</button>
          </>
        )}
        {mode === 'unlock' && (
          <>
            <p className="muted text-center text-sm">Enter your separate encryption passphrase to decrypt your diary on this device.</p>
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void unlock(passphrase) }}>
              <input className="input" type="password" autoComplete="current-password" required placeholder="Encryption passphrase" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} />
              {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Unlocking…' : 'Unlock diary'}</button>
            </form>
            <button type="button" className="btn-ghost w-full" onClick={() => { setError(''); setMode('recover') }}>Forgot passphrase? Use recovery key</button>
          </>
        )}
        {mode === 'recover' && (
          <>
            <p className="muted text-center text-sm">Use the recovery key you saved during setup, then choose a new encryption passphrase.</p>
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void recover() }}>
              <input className="input font-mono" autoComplete="off" required placeholder="Recovery key" value={recoveryInput} onChange={(event) => setRecoveryInput(event.target.value)} />
              <input className="input" type="password" autoComplete="new-password" minLength={12} required placeholder="New encryption passphrase" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} />
              <input className="input" type="password" autoComplete="new-password" minLength={12} required placeholder="Confirm new passphrase" value={confirmPassphrase} onChange={(event) => setConfirmPassphrase(event.target.value)} />
              {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Recovering…' : 'Recover and unlock'}</button>
            </form>
            <button type="button" className="btn-ghost w-full" onClick={() => { setError(''); setMode('unlock') }}>Back to unlock</button>
          </>
        )}
        {mode === 'migrating' && (
          <>
            <p className="muted text-center text-sm">Encrypting existing entries and attachments in your browser. Keep this tab open. Progress: {progress || 'starting…'}</p>
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            {error && unlockedKey && <button type="button" className="btn-primary w-full" onClick={() => void migrateAndOpen(unlockedKey)}>Retry encryption</button>}
          </>
        )}
      </section>
    </div>
  )
}
