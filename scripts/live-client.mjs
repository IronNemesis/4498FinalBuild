import fs from 'node:fs'
const env = Object.fromEntries(
  fs
    .readFileSync('.env.local', 'utf8')
    .trim()
    .split('\n')
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
)
export const url = env.VITE_SUPABASE_URL,
  key = env.VITE_SUPABASE_KEY
export async function signIn(name = 'justin', workspace = 'practice') {
  const res = await fetch(url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `${name}@centralcoastsurf.test`, password: 'surf1234' }),
  })
  const session = await res.json()
  if (!res.ok) throw new Error(`Sign-in HTTP ${res.status}`)
  return async function call(action, args = []) {
    const r = await fetch(url + '/functions/v1/scheduling-api', {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + session.access_token,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action, args, workspace }),
    })
    const data = await r.json()
    if (!r.ok || data.error) throw new Error(data.error || `HTTP ${r.status}`)
    return data
  }
}
