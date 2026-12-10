import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AuthScreen from '../../components/AuthScreen'
import { Alert } from '../../components/ui'
import { publicRequest, authenticate } from '../../domain/api'
import { receive } from '../../domain/store'
import { request } from '../../domain/api'
import { useAuth } from '../../auth'
export default function SetPassword() {
  const { token = '' } = useParams(),
    nav = useNavigate(),
    { signIn } = useAuth()
  const [info, setInfo] = useState<{ name: string; email: string; kind: string } | null>(null),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false)
  useEffect(() => {
    let active = true
    publicRequest('resolveInvite', [token])
      .then((d) => {
        if (active) setInfo(d.result as typeof info)
      })
      .catch((e) => {
        if (active) setError(e.message)
      })
    return () => {
      active = false
    }
  }, [token])
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password !== confirm) {
      setError('The passwords do not match.')
      return
    }
    setBusy(true)
    setError('')
    try {
      await publicRequest('activateInvite', [token, password])
      await authenticate(info!.email, password)
      receive(await request('snapshot'))
      const data = await request('snapshot')
      const me = data.db!.users.find((u) => u.email === info!.email)!
      signIn(me.id)
      nav('/availability')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <AuthScreen>
      <h1>{info?.kind === 'reset' ? 'Reset your password' : 'Welcome aboard'}</h1>
      {error && <Alert kind="error">{error}</Alert>}
      {info && (
        <form className="stack mt-lg" onSubmit={submit}>
          <p>
            Choose a password for {info.name} ({info.email}).
          </p>
          <label className="field">
            New password
            <input
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <label className="field">
            Confirm password
            <input
              type="password"
              minLength={8}
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </label>
          <p className="small muted">
            Use at least eight characters, including a letter and a number.
          </p>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : 'Set password & sign in'}
          </button>
        </form>
      )}
      <Link to="/">Back to sign in</Link>
    </AuthScreen>
  )
}
