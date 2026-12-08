'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Eye, EyeOff, Mail } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import AuthShell from '@/components/AuthShell'
import { unlockAccountVault } from '@/lib/e2ee-auth'

export default function Register() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [acceptsPasswordLoss, setAcceptsPasswordLoss] = useState(false)
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr('')
    if (password.length < 8) return setErr('Password must be at least 8 characters.')
    if (password !== confirmPassword) return setErr('Passwords do not match.')
    if (!acceptsPasswordLoss) return setErr('Confirm that you understand a password reset or change makes your encrypted diary unrecoverable.')
    setBusy(true)
    const sb = createClient()
    const { data, error } = await sb.auth.signUp({
      email, password,
      options: { data: { username }, emailRedirectTo: `${location.origin}/dashboard` },
    })
    if (error) {
      setBusy(false)
      return setErr(error.message)
    }
    if (data.session) {
      try {
        await unlockAccountVault(data.session.user.id, password)
        setPassword('')
        setConfirmPassword('')
        router.replace('/dashboard')
        router.refresh()
      } catch (cause) {
        const { error: signOutError } = await sb.auth.signOut()
        const detail = cause instanceof Error ? cause.message : 'Could not initialize diary encryption.'
        setPassword('')
        setConfirmPassword('')
        setErr(signOutError ? `${detail} Sign-out also failed: ${signOutError.message}` : detail)
      } finally {
        setBusy(false)
      }
    } else {
      setBusy(false)
      setPassword('')
      setConfirmPassword('')
      setInfo('Account created. Check your email to confirm, then sign in. Your account password also protects your diary; if it is reset or changed, encrypted entries cannot be recovered.')
    }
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
          <label className="flex items-start gap-2 text-xs text-amber-100">
            <input type="checkbox" className="mt-0.5" checked={acceptsPasswordLoss} onChange={(e) => setAcceptsPasswordLoss(e.target.checked)} />
            <span>I understand that forgetting, resetting, or changing my account password makes my encrypted diary unrecoverable. Supabase Auth receives my password, so this is not E2EE against the authentication service.</span>
          </label>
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
