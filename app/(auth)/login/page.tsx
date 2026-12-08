'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell from '@/components/AuthShell'
import { unlockAccountVault } from '@/lib/e2ee-auth'

export default function Login() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr('')
    const sb = createClient()
    const { data, error } = await sb.auth.signInWithPassword({ email, password })
    if (error || !data.user) {
      setBusy(false)
      return setErr(error?.message ?? 'Could not sign in.')
    }
    try {
      await unlockAccountVault(data.user.id, password)
      setPassword('')
      router.replace('/dashboard')
      router.refresh()
    } catch (cause) {
      const { error: signOutError } = await sb.auth.signOut()
      const detail = cause instanceof Error ? cause.message : 'Could not unlock the encrypted diary.'
      setPassword('')
      setErr(signOutError ? `${detail} Sign-out also failed: ${signOutError.message}` : detail)
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthShell title="Welcome Back" subtitle="Sign in to continue your journey">
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="login-email">Email</label>
          <div className="relative">
            <Mail aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-lav-300" size={17} />
            <input id="login-email" autoComplete="email" className="input pl-10" type="email" placeholder="example@gmail.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="login-password">Password</label>
          <div className="relative">
            <input id="login-password" autoComplete="current-password" className="input pr-11" type={showPassword ? 'text' : 'password'} placeholder="Enter your password" required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-lav-300">
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <div className="mt-2 text-right text-xs">
            <Link href="/forgot" className="text-lav-300 hover:text-white">Forgot Password?</Link>
          </div>
        </div>
        <p className="muted text-xs">Your account password unlocks your encrypted diary. Resetting or changing it makes existing entries unrecoverable. Supabase Auth receives your password, so this is not E2EE against the authentication service.</p>
        {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Signing in…' : 'Login'}</button>
        <div className="auth-divider flex items-center gap-3 py-1 text-xs text-slate-400">OR</div>
        <p className="text-center text-xs text-slate-400">
          Don&apos;t have an account?{' '}
          <Link href="/register" className="text-lav-300 hover:text-white">Create Account</Link>
        </p>
      </form>
    </AuthShell>
  )
}
