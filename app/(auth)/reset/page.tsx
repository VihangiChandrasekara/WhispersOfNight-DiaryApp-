'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import AuthShell from '@/components/AuthShell'
import { clearActiveVault } from '@/lib/e2ee'
import { setUnlocked } from '@/lib/lock'

export default function Reset() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [acceptsDataLoss, setAcceptsDataLoss] = useState(false)
  const [err, setErr] = useState('')
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setErr('Password must be at least 8 characters.')
    if (!acceptsDataLoss) return setErr('Confirm that you understand your existing encrypted diary cannot be recovered.')
    const sb = createClient()
    const { data, error } = await sb.auth.getUser()
    if (error || !data.user) return setErr(error?.message ?? 'Could not verify your account.')
    const { error: updateError } = await sb.auth.updateUser({ password })
    if (updateError) return setErr(updateError.message)
    clearActiveVault(data.user.id)
    setUnlocked(false)
    const { error: signOutError } = await sb.auth.signOut()
    if (signOutError) return setErr(`Password changed, but sign-out failed: ${signOutError.message}`)
    router.replace('/login')
    router.refresh()
  }
  return (
    <AuthShell title="Choose a new password" subtitle="Open this page from the link in your email.">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-amber-100">Your account password unlocks your encrypted diary. Resetting it permanently makes existing entries unreadable; there is no recovery key.</p>
        <input className="input" type="password" required minLength={8} placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <label className="flex items-start gap-2 text-xs text-amber-100">
          <input type="checkbox" className="mt-0.5" checked={acceptsDataLoss} onChange={(e) => setAcceptsDataLoss(e.target.checked)} />
          <span>I understand my existing encrypted diary will be unrecoverable after this password reset.</span>
        </label>
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button className="btn-primary w-full">Update password</button>
      </form>
    </AuthShell>
  )
}
