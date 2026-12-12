import { useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle2, CircleDashed, Gauge, Layers3, ListTodo } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Spinner } from '../components/ui/Spinner'
import { useAuth } from '../hooks/use-auth'
import { STATUSES } from '../lib/constants'
import { supabase } from '../lib/supabase'

const workflowIcons = { todo: ListTodo, in_progress: Gauge, qa: CircleDashed, released: CheckCircle2 }
export default function LoginPage() {
  const { session, loading } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function signIn(event: FormEvent) {
    event.preventDefault()
    if (!supabase || busy) return
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !password) {
      setError('Enter a valid email address and password.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const result = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (result.error) throw result.error
    } catch {
      const message = 'Could not sign in. Check your credentials and try again.'
      setError(message)
      toast.error(message)
    } finally { setBusy(false) }
  }

  if (loading) return <div className="center full-height"><Spinner label="Checking your session" /></div>
  if (session) return <Navigate replace to="/" />

  return <main className="login-screen">
    <a className="skip-link" href="#login-title">Skip to sign in</a>
    <div className="login-layout">
      <section className="login-card" aria-labelledby="login-title">
        <div className="brand"><span className="brand-mark"><Layers3 size={22} aria-hidden /></span>TicketFlow</div>
        <div className="login-heading">
          <h1 id="login-title" tabIndex={-1}>Sign in</h1>
          <p className="muted">Use your company account to access projects and tasks.</p>
        </div>
        <form className="form-stack" onSubmit={signIn} noValidate>
          <label>Email address<Input type="email" autoComplete="username" value={email}
            onChange={event => setEmail(event.target.value)} required /></label>
          <label>Password<Input type="password" autoComplete="current-password" value={password}
            onChange={event => setPassword(event.target.value)} required /></label>
          {!supabase && <p className="inline-error" role="alert">Sign-in is unavailable until Supabase is configured.</p>}
          {error && <p className="inline-error" role="alert">{error}</p>}
          <Button type="submit" busy={busy} disabled={!supabase}>Sign in</Button>
        </form>
      </section>
      <section className="workflow-panel" aria-labelledby="workflow-title">
        <h2 id="workflow-title">Task workflow</h2>
        <ol className="workflow-list" aria-label="Task status sequence">
          {STATUSES.map(({ value, label }) => {
            const Icon = workflowIcons[value]
            return <li key={value} data-status={value}><Icon size={20} aria-hidden /><span>{label}</span></li>
          })}
        </ol>
      </section>
    </div>
  </main>
}
