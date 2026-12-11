import assert from 'node:assert/strict'
import { signIn, url, key } from './live-client.mjs'
const endpoint = url + '/functions/v1/scheduling-api'
const unauth = await fetch(endpoint, {
  method: 'POST',
  headers: { apikey: key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ action: 'snapshot' }),
})
assert.equal(unauth.status, 401)
const instructor = await signIn('maya')
const snap = await instructor('snapshot')
await assert.rejects(() => instructor('saveMemory', ['unauthorized preference']), /Owner access/)
const kai = snap.db.users.find((u) => u.id === 'kai')
await assert.rejects(
  () => instructor('saveAvailability', ['kai', kai.availability, kai.preferences]),
  /only change your own/,
)
const cron = await fetch(endpoint, {
  method: 'POST',
  headers: { apikey: key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ action: 'tick' }),
})
assert.equal(cron.status, 401)
for (const name of ['ccss_state', 'ccss_preferences', 'ccss_work', 'ccss_runs', 'ccss_messages']) {
  const table = await fetch(url + '/rest/v1/' + name + '?select=id', { headers: { apikey: key } })
  assert.ok([401, 403].includes(table.status), name + ' must reject anonymous reads')
}
const secret = await fetch(url + '/rest/v1/rpc/ccss_secret', {
  method: 'POST',
  headers: { apikey: key, 'Content-Type': 'application/json' },
  body: JSON.stringify({ secret_name: 'CCSS_ANTHROPIC_API_KEY' }),
})
assert.ok([401, 403, 404].includes(secret.status))
console.log(
  'PASS: unauthenticated access, owner-only actions, cross-instructor mutation, scheduler auth, direct table access, and secret RPC access are blocked.',
)
