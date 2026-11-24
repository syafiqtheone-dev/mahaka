import { useState } from 'react'
import type { FormEvent } from 'react'
import { Loader2, LockKeyhole, LogIn } from 'lucide-react'
import { supabase } from '../lib/supabaseClient'
import { Button, InfoNote } from './ui'

export function AuthGate() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!supabase) {
      setError('Supabase is not configured.')
      return
    }
    setError('')
    setBusy(true)
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password })
    setBusy(false)
    if (signInError) setError(signInError.message)
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-brand">
          <span className="auth-logo">BBM</span>
          <div>
            <div className="auth-company">PT Borneo Bersinergi Mandiri</div>
            <div className="auth-sub">PKS Operations Dashboard</div>
          </div>
        </div>

        <div className="auth-icon">
          <LockKeyhole size={20} />
        </div>
        <h1>Sign in to continue</h1>
        <p className="auth-hint">
          This workspace is cloud-connected. Sign in with your Supabase account to load and save
          operational data.
        </p>

        <form className="auth-form" onSubmit={submit} noValidate>
          <label className="form-field">
            <span>Email</span>
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              required
            />
          </label>
          <label className="form-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              required
            />
          </label>
          {error ? <InfoNote tone="danger">{error}</InfoNote> : null}
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? <Loader2 size={15} className="spin" /> : <LogIn size={15} />}
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </div>
    </div>
  )
}