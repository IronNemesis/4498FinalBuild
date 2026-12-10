import fs from 'node:fs'
const env = Object.fromEntries(
  fs
    .readFileSync('.env.local', 'utf8')
    .trim()
    .split('\n')
    .map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1)]),
)
const url = env.VITE_SUPABASE_URL,
  key = env.VITE_SUPABASE_KEY
const auth = await fetch(url + '/auth/v1/token?grant_type=password', {
  method: 'POST',
  headers: { apikey: key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ email: 'justin@centralcoastsurf.test', password: 'surf1234' }),
})
const session = await auth.json()
console.log('Owner authentication:', auth.status)
if (!auth.ok) {
  console.log(session)
  process.exit(1)
}
const res = await fetch(url + '/functions/v1/scheduling-api', {
  method: 'POST',
  headers: {
    apikey: key,
    Authorization: 'Bearer ' + session.access_token,
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({ action: 'snapshot' }),
})
const data = await res.json()
console.log(
  'Snapshot:',
  res.status,
  data.error || {
    lessons: data.db?.lessons.length,
    users: data.db?.users.length,
    integrations: data.agent?.integrations,
  },
)
if (!res.ok || data.error) process.exit(1)
