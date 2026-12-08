'use client'
import { useEffect, useRef, useState } from 'react'
import { KeyRound } from 'lucide-react'
import { useApp } from '@/components/AppContext'
import { clearActiveVault, getActiveVault, isVaultUnlocked, setActiveVault } from '@/lib/e2ee'
import { unlockAccountVault } from '@/lib/e2ee-auth'
import { migrateExistingData } from '@/lib/e2ee-data'

type Mode = 'checking' | 'unlock' | 'migrating' | 'open'

export default function EncryptionGate({ children }: { children: React.ReactNode }) {
  const { user, settings } = useApp()
  const [mode, setMode] = useState<Mode>('checking')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const initializedUser = useRef<string | null>(null)

  const settingsRecord = settings as (typeof settings & Record<string, unknown>) | null
  const supportsE2eeSchema = !!settingsRecord && 'e2ee_enabled' in settingsRecord
  const vaultEnabled = !!settingsRecord?.e2ee_enabled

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

  useEffect(() => {
    if (!settingsRecord) return
    if (initializedUser.current === user.id) return
    initializedUser.current = user.id
    if (!supportsE2eeSchema) {
      setError('Encryption database setup is missing. Apply the current E2EE SQL migration before continuing.')
      setMode('unlock')
      return
    }
    if (isVaultUnlocked(user.id)) {
      const key = getActiveVault(user.id)
      setMode('migrating')
      void migrateAndOpen(key)
      return
    }
    clearActiveVault()
    setError('')
    setMode('unlock')
    // The effect only initializes a vault after settings load or account changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsRecord, supportsE2eeSchema, user.id])

  async function unlock() {
    setBusy(true)
    setError('')
    try {
      const key = await unlockAccountVault(user.id, password)
      setActiveVault(user.id, key)
      setPassword('')
      await migrateAndOpen(key)
    } catch (cause) {
      setError(cause instanceof Error
        ? cause.message
        : 'Could not unlock the diary. If your account password was changed or reset, the old diary cannot be recovered.')
    } finally {
      setBusy(false)
    }
  }

  if (mode === 'open') return <>{children}</>
  if (mode === 'checking') return <div className="flex min-h-screen items-center justify-center text-slate-400">Preparing encrypted diary…</div>

  if (mode === 'migrating') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0e0924] p-4">
        <section className="card w-full max-w-md space-y-4 text-center">
          <p className="muted text-sm">Encrypting existing entries and attachments in your browser. Keep this tab open. Progress: {progress || 'starting…'}</p>
          {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
          {error && <button type="button" className="btn-primary w-full" onClick={() => void migrateAndOpen(getActiveVault(user.id))}>Retry encryption</button>}
        </section>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#0e0924] p-4">
      <section className="card my-auto w-full max-w-md space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-lav-500/20 text-lav-300"><KeyRound size={22} /></div>
        <h1 className="text-center text-lg font-semibold text-white">{vaultEnabled ? 'Unlock your encrypted diary' : 'Enable diary encryption'}</h1>
        {!supportsE2eeSchema && <p role="alert" className="text-sm text-amber-200">{error}</p>}
        {supportsE2eeSchema && (
          <>
            <p className="muted text-center text-sm">Use your account password to unlock your diary. It is processed in this browser to derive the key and is not saved by the diary app.</p>
            {!vaultEnabled && <p className="muted text-center text-sm">Your existing entries will be encrypted in this browser after you continue.</p>}
            <p className="muted text-center text-xs">If you forget, reset, or change your account password, the encrypted diary cannot be recovered. Supabase Auth receives your password for sign-in, so this is not end-to-end encryption against the authentication service.</p>
            <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void unlock() }}>
              <input
                className="input"
                type="password"
                autoComplete="current-password"
                required
                placeholder="Account password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Unlocking…' : vaultEnabled ? 'Unlock diary' : 'Encrypt and continue'}</button>
            </form>
          </>
        )}
      </section>
    </div>
  )
}
