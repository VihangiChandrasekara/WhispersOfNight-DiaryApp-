'use client'
import { useState } from 'react'
import Link from 'next/link'
import { Eye, EyeOff, Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell from '@/components/AuthShell'

export default function Register() {
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    if (password.length < 8) return setErr('Password must be at least 8 characters.')
    if (password !== confirmPassword) return setErr('Passwords do not match.')
    setBusy(true)
    const { data, error } = await createClient().auth.signUp({
      email, password,
      options: { data: { username }, emailRedirectTo: `${location.origin}/dashboard` },
    })
    setBusy(false)
    if (error) return setErr(error.message)
    if (data.session) location.href = '/dashboard'
    else setInfo('Account created. Check your email to confirm, then sign in.')
  }
  return (
    <AuthShell title="Create Account" subtitle="Begin your personal diary today">
      {info ? (
        <div className="space-y-4"><p className="text-sm text-emerald-300">{info}</p><Link href="/login" className="btn-primary w-full">Go to sign in</Link></div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <div>
            <label className="label" htmlFor="register-name">Full Name</label>
            <input id="register-name" autoComplete="name" className="input" required value={username} onChange={(e) => setUsername(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="register-email">Email Address</label>
            <div className="relative">
              <Mail aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-lav-300" size={17} />
              <input id="register-email" autoComplete="email" className="input pl-10" type="email" placeholder="example@gmail.com" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="register-password">Password</label>
            <div className="relative">
              <input id="register-password" autoComplete="new-password" className="input pr-11" type={showPassword ? 'text' : 'password'} required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-lav-300">
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="register-confirm-password">Confirm Password</label>
            <div className="relative">
              <input id="register-confirm-password" autoComplete="new-password" className="input pr-11" type={showConfirmPassword ? 'text' : 'password'} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              <button type="button" aria-label={showConfirmPassword ? 'Hide password' : 'Show password'} onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-lav-300">
                {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>
          {err && <p role="alert" className="text-sm text-red-300">{err}</p>}
          <button className="btn-primary w-full" disabled={busy}>{busy ? 'Creating…' : 'Sign Up'}</button>
          <p className="text-center text-xs text-slate-400">
            Already have an account? <Link href="/login" className="text-lav-300 hover:text-white">Login</Link>
          </p>
        </form>
      )}
    </AuthShell>
  )
}
