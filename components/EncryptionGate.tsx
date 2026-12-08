'use client'
import { useEffect, useMemo, useRef, useState } from 'react'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { useApp } from '@/components/AppContext'
import {
  clearActiveVault,
  createPrfSalt,
  createVault,
  getActiveVault,
  isVaultUnlocked,
  recoverVault,
  setActiveVault,
  unlockVault,
  unlockVaultWithPasskey,
  wrapVaultWithPasskey,
  type NewVault,
  type VaultDeviceKey,
  type VaultKeyEnvelope,
} from '@/lib/e2ee'
import { migrateExistingData } from '@/lib/e2ee-data'

type Mode = 'checking' | 'setup' | 'recovery-key' | 'unlock' | 'legacy-unlock' | 'recover' | 'migrating' | 'open'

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
  const [recoveryInput, setRecoveryInput] = useState('')
  const pendingVault = useRef<NewVault | null>(null)
  const [recoveryKey, setRecoveryKey] = useState('')
  const [savedRecovery, setSavedRecovery] = useState(false)
  const [deviceKeys, setDeviceKeys] = useState<VaultDeviceKey[]>([])
  const [busy, setBusy] = useState(false)
  const [unlockedKey, setUnlockedKey] = useState<CryptoKey | null>(null)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')

  const settingsRecord = settings as (typeof settings & Record<string, unknown>) | null
  const supportsE2eeSchema = !!settingsRecord && 'e2ee_enabled' in settingsRecord
  const envelope = useMemo(() => envelopeFrom(settingsRecord ?? {}), [settingsRecord])
  const hasLegacyPassphrase = !!settingsRecord?.e2ee_salt && !!settingsRecord?.e2ee_passphrase_wrapped_key

  useEffect(() => () => { pendingVault.current?.rawVaultKey.fill(0) }, [])

  useEffect(() => {
    if (!settingsRecord) return
    let cancelled = false
    async function prepareVault() {
      setError('')
      if (!supportsE2eeSchema || !settingsRecord?.e2ee_enabled) {
        setMode('setup')
        return
      }
      if (isVaultUnlocked(user.id)) {
        setUnlockedKey(getActiveVault(user.id))
        setMode('migrating')
        return
      }
      clearActiveVault()
      setMode('checking')
      const { data, error: loadError } = await createClient()
        .from('e2ee_device_keys')
        .select('credential_id,iv,wrapped_key')
        .eq('user_id', user.id)
      if (cancelled) return
      if (loadError) {
        setDeviceKeys([])
        setError(`Could not load passkey setup. Apply the current E2EE SQL migration before continuing. ${loadError.message}`)
        setMode(hasLegacyPassphrase ? 'legacy-unlock' : 'recover')
        return
      }
      const records = (data ?? []) as VaultDeviceKey[]
      setDeviceKeys(records)
      if (records.length > 0) setMode('unlock')
      else setMode(hasLegacyPassphrase ? 'legacy-unlock' : 'recover')
    }
    void prepareVault()
    return () => { cancelled = true }
  }, [hasLegacyPassphrase, settingsRecord, supportsE2eeSchema, user.id])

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

  async function saveDeviceKey(rawVaultKey: Uint8Array, prfSalt: string) {
    const deviceKey = await wrapVaultWithPasskey(rawVaultKey, prfSalt, user.id, user.email ?? '')
    const { error: saveError } = await createClient().from('e2ee_device_keys').insert({
      user_id: user.id,
      ...deviceKey,
    })
    if (saveError) throw new Error(`Could not save this passkey. Apply the current E2EE SQL migration and try again. ${saveError.message}`)
    setDeviceKeys((current) => [...current, deviceKey])
  }

  async function createVaultForSetup() {
    setError('')
    setBusy(true)
    try {
      const vault = await createVault()
      pendingVault.current = vault
      setRecoveryKey(vault.recoveryKey)
      setMode('recovery-key')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create encryption keys.')
    } finally {
      setBusy(false)
    }
  }

  async function confirmRecoverySaved() {
    const vault = pendingVault.current
    if (!vault || !savedRecovery) return
    setBusy(true)
    setError('')
    try {
      const deviceKey = await wrapVaultWithPasskey(vault.rawVaultKey, vault.prfSalt, user.id, user.email ?? '')
      const { error: settingsError } = await createClient().from('user_settings').update({
        e2ee_enabled: true,
        e2ee_prf_salt: vault.prfSalt,
        e2ee_recovery_iv: vault.recoveryIv,
        e2ee_recovery_wrapped_key: vault.recoveryWrappedKey,
      }).eq('user_id', user.id)
      if (settingsError) throw new Error(`Could not save encryption setup. Apply the current E2EE SQL migration. ${settingsError.message}`)
      const { error: keyError } = await createClient().from('e2ee_device_keys').insert({
        user_id: user.id,
        ...deviceKey,
      })
      if (keyError) throw new Error(`Could not save this passkey. Your recovery key is saved; retry setup or use recovery. ${keyError.message}`)
      setDeviceKeys([deviceKey])
      setActiveVault(user.id, vault.key)
      setUnlockedKey(vault.key)
      vault.rawVaultKey.fill(0)
      pendingVault.current = null
      setRecoveryKey('')
      await reload()
      await migrateAndOpen(vault.key)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not finish encryption setup.')
    } finally {
      setBusy(false)
    }
  }

  async function unlockWithPasskey() {
    setBusy(true)
    setError('')
    try {
      const key = await unlockVaultWithPasskey(String(settingsRecord?.e2ee_prf_salt ?? ''), deviceKeys)
      setActiveVault(user.id, key)
      setUnlockedKey(key)
      await migrateAndOpen(key)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not unlock the diary. Use your recovery key or try another passkey.')
    } finally {
      setBusy(false)
    }
  }

  async function unlockLegacyVault() {
    setBusy(true)
    setError('')
    let rawVaultKey: Uint8Array | null = null
    try {
      const unlocked = await unlockVault(passphrase, envelope)
      rawVaultKey = unlocked.rawVaultKey
      const prfSalt = String(settingsRecord?.e2ee_prf_salt || createPrfSalt())
      if (!settingsRecord?.e2ee_prf_salt) {
        const { error: saltError } = await createClient().from('user_settings').update({ e2ee_prf_salt: prfSalt }).eq('user_id', user.id)
        if (saltError) throw new Error(`Could not save passkey setup. Apply the current E2EE SQL migration. ${saltError.message}`)
      }
      await saveDeviceKey(rawVaultKey, prfSalt)
      setActiveVault(user.id, unlocked.key)
      setUnlockedKey(unlocked.key)
      setPassphrase('')
      await migrateAndOpen(unlocked.key)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not unlock this older encrypted diary.')
    } finally {
      rawVaultKey?.fill(0)
      setBusy(false)
    }
  }

  async function recoverOnThisDevice() {
    setBusy(true)
    setError('')
    let rawVaultKey: Uint8Array | null = null
    try {
      const unlocked = await recoverVault(recoveryInput, envelope)
      rawVaultKey = unlocked.rawVaultKey
      const prfSalt = String(settingsRecord?.e2ee_prf_salt || createPrfSalt())
      if (!settingsRecord?.e2ee_prf_salt) {
        const { error: saltError } = await createClient().from('user_settings').update({ e2ee_prf_salt: prfSalt }).eq('user_id', user.id)
        if (saltError) throw new Error(`Could not save passkey setup. Apply the current E2EE SQL migration. ${saltError.message}`)
      }
      await saveDeviceKey(rawVaultKey, prfSalt)
      setActiveVault(user.id, unlocked.key)
      setUnlockedKey(unlocked.key)
      setRecoveryInput('')
      await migrateAndOpen(unlocked.key)
    } catch (cause) {
      setError(cause instanceof Error ? `Recovery failed: ${cause.message}` : 'Recovery failed. Verify the recovery key and try again.')
    } finally {
      rawVaultKey?.fill(0)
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
        : mode === 'legacy-unlock'
          ? 'Upgrade diary unlock'
          : mode === 'recover'
            ? 'Add this device'
            : 'Encrypting your diary'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0e0924] p-4">
      <section className="card my-auto w-full max-w-md space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lav-500/20 text-lav-300">
          {mode === 'setup' || mode === 'recovery-key' ? <ShieldCheck size={22} /> : <KeyRound size={22} />}
        </div>
        <h1 className="text-center text-lg font-semibold text-white">{heading}</h1>
        {mode === 'setup' && !supportsE2eeSchema && (
          <p role="alert" className="text-sm text-amber-200">Encryption database setup is missing. Do not continue; apply the E2EE SQL migration first.</p>
        )}
        {mode === 'setup' && supportsE2eeSchema && (
          <>
            <p className="muted text-center text-sm">Create a passkey for this diary. Your device’s screen lock or biometric prompt unlocks it; the passkey PRF protects the vault key before it is saved.</p>
            <p className="muted text-center text-xs">Save the recovery key for a new device, a different app domain, or if you lose access to your passkeys. Without a passkey or recovery key, encrypted data cannot be recovered.</p>
            <p className="muted text-center text-xs">Entries, moods, special moments, photos, and voice notes are encrypted before upload. Account details, profile photo, and app preferences are not end-to-end encrypted. Old backups may retain plaintext until they expire; downloaded app backups are unencrypted.</p>
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <button type="button" className="btn-primary w-full" disabled={busy} onClick={() => void createVaultForSetup()}>{busy ? 'Preparing keys…' : 'Create encrypted diary'}</button>
          </>
        )}
        {mode === 'recovery-key' && (
          <>
            <p className="muted text-center text-sm">Keep this recovery key private and offline. It is shown only once and can unlock your diary to register a passkey on another device.</p>
            <RecoveryKeyCard value={recoveryKey} />
            <label className="flex items-start gap-2 text-sm text-slate-200"><input type="checkbox" className="mt-1" checked={savedRecovery} onChange={(event) => setSavedRecovery(event.target.checked)} /> I saved this key somewhere safe.</label>
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <button type="button" className="btn-primary w-full" disabled={!savedRecovery || busy} onClick={() => void confirmRecoverySaved()}>{busy ? 'Creating passkey…' : 'Create passkey and encrypt my data'}</button>
          </>
        )}
        {mode === 'unlock' && (
          <>
            <p className="muted text-center text-sm">Use a registered passkey. Your browser will request your device screen lock, PIN, or biometric.</p>
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <button type="button" className="btn-primary w-full" disabled={busy || deviceKeys.length === 0} onClick={() => void unlockWithPasskey()}>{busy ? 'Unlocking…' : 'Unlock with passkey'}</button>
            <button type="button" className="btn-ghost w-full" onClick={() => { setError(''); setMode('recover') }}>Use recovery key to add this device</button>
          </>
        )}
        {mode === 'legacy-unlock' && (
          <>
            <p className="muted text-center text-sm">This diary was set up with an older encryption passphrase. Enter it once to add a passkey; future unlocks use your device.</p>
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void unlockLegacyVault() }}>
              <input className="input" type="password" autoComplete="current-password" required placeholder="Old encryption passphrase" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} />
              {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Adding passkey…' : 'Unlock and add passkey'}</button>
            </form>
            <button type="button" className="btn-ghost w-full" onClick={() => { setError(''); setMode('recover') }}>Use recovery key instead</button>
          </>
        )}
        {mode === 'recover' && (
          <>
            <p className="muted text-center text-sm">Enter your recovery key to unlock the vault and register a passkey on this device. Existing passkeys remain available.</p>
            {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void recoverOnThisDevice() }}>
              <input className="input font-mono" autoComplete="off" required placeholder="Recovery key" value={recoveryInput} onChange={(event) => setRecoveryInput(event.target.value)} />
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Registering passkey…' : 'Recover and add passkey'}</button>
            </form>
            {(deviceKeys.length > 0 || hasLegacyPassphrase) && (
              <button type="button" className="btn-ghost w-full" onClick={() => { setError(''); setMode(deviceKeys.length ? 'unlock' : 'legacy-unlock') }}>Back</button>
            )}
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
