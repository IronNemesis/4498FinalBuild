// UC-18 Log In
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { useAuth } from '../../auth'
import { login } from '../../domain/ops'
import { useStore } from '../../domain/store'
import { DEMO_PASSWORD } from '../../domain/seed'
import { Alert } from '../../components/ui'
import AuthScreen from '../../components/AuthScreen'
import { initials } from '../../components/initials'

export default function Login() {
  const { signIn, notice } = useAuth()
  const { db } = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const r = await login(email, password)
    if (r.ok) signIn(r.value)
    else setError(r.error)
  }

  const quick = (em: string) => {
    setEmail(em)
    setPassword(DEMO_PASSWORD)
    setError(null)
  }

  const people = db.users
    .filter((u) => u.active)
    .sort((a, b) => (a.role === b.role ? 0 : a.role === 'owner' ? -1 : 1))
  return (
    <AuthScreen>
      <h1>Sign in</h1>
      <p className="lede">Welcome back. Sign in to see your lessons.</p>
      <form className="stack mt-lg" onSubmit={submit}>
        {notice && <Alert kind="info">{notice}</Alert>}
        {error && <Alert kind="error">{error}</Alert>}
        <label className="field">
          Email
          <input
            type="email"
            autoComplete="username"
            placeholder="you@centralcoastsurf.test"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="field">
          <span className="row" style={{ justifyContent: 'space-between' }}>
            Password
            <Link to="/forgot" className="tiny" style={{ fontWeight: 550 }}>
              Forgot password?
            </Link>
          </span>
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        <button className="btn primary lg block" type="submit">
          <LogIn size={17} />
          Sign in
        </button>
      </form>
      <div className="or">Grading demo accounts</div>
      <p className="tiny muted" style={{ marginBottom: 10 }}>
        Pick a person to fill in their sign-in (password “{DEMO_PASSWORD}”). Use a second tab to be
        the owner and an instructor at once.
      </p>
      <div className="demo-users">
        {people.map((u) => (
          <button
            key={u.id}
            type="button"
            className={`${u.role === 'owner' ? 'owner' : ''} ${email === u.email ? 'on' : ''}`}
            onClick={() => quick(u.email)}
          >
            <span className="avatar">{initials(u.name)}</span>
            <span style={{ minWidth: 0 }}>
              <b>{u.name}</b>
              <span>{u.role === 'owner' ? 'Owner' : 'Instructor'}</span>
            </span>
          </button>
        ))}
      </div>
    </AuthScreen>
  )
}
