'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import AuthShell from '@/components/AuthShell'

export default function Reset() {
  const router = useRouter()
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setErr('Password must be at least 8 characters.')
    const { error } = await createClient().auth.updateUser({ password })
    if (error) setErr(error.message); else router.replace('/dashboard')
  }
  return (
    <AuthShell title="Choose a new password" subtitle="Open this page from the link in your email.">
      <form onSubmit={submit} className="space-y-4">
        <input className="input" type="password" required minLength={8} placeholder="New password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {err && <p className="text-sm text-red-400">{err}</p>}
        <button className="btn-primary w-full">Update password</button>
      </form>
    </AuthShell>
  )
}
