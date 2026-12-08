'use client'
import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import AuthShell from '@/components/AuthShell'

export default function Forgot() {
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr('')
    const { error } = await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset` })
    if (error) setErr(error.message); else setMsg('If that email exists, a reset link is on its way.')
  }
  return (
    <AuthShell title="Reset password" subtitle="We'll email you a link to choose a new password.">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-amber-100">Your account password unlocks your encrypted diary. Resetting it permanently makes existing entries unreadable; there is no recovery key.</p>
        <input className="input" type="email" required placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
        {err && <p className="text-sm text-red-400">{err}</p>}
        {msg && <p className="text-sm text-emerald-300">{msg}</p>}
        <button className="btn-primary w-full">Send reset link</button>
        <p className="text-center text-sm"><Link href="/login" className="text-lav-300 hover:underline">Back to sign in</Link></p>
      </form>
    </AuthShell>
  )
}
