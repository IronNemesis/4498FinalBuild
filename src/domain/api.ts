import type { DB } from './types'
const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_KEY as string
const SESSION = 'ccss-backend-session'
const WORKSPACE = 'ccss-workspace'
const requestedWorkspace = new URLSearchParams(window.location.search).get('workspace')
if (requestedWorkspace && ['presentation', 'practice', 'demo'].includes(requestedWorkspace))
  sessionStorage.setItem(WORKSPACE, requestedWorkspace)
export const currentWorkspace = () => sessionStorage.getItem(WORKSPACE) || 'presentation'
export function switchWorkspace(workspace: string) {
  const url = new URL(window.location.href)
  url.searchParams.set('workspace', workspace)
  window.location.assign(url.toString())
}
type Session = { access_token: string; refresh_token: string; expires_at: number }
export function clearSession() {
  sessionStorage.removeItem(SESSION)
}
export function backendSession(): Session | null {
  try {
    return JSON.parse(sessionStorage.getItem(SESSION) || 'null')
  } catch {
    return null
  }
}
export async function authenticate(email: string, password: string) {
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.msg || data.error_description || 'Sign-in failed.')
  sessionStorage.setItem(
    SESSION,
    JSON.stringify({ ...data, expires_at: Date.now() + data.expires_in * 1000 }),
  )
}
export type ApiResponse = {
  db?: DB
  revision?: number
  result?: unknown
  agent?: unknown
  error?: string
  workspace?: string
}
export async function request(action: string, args: unknown[] = []): Promise<ApiResponse> {
  let session = backendSession()
  if (!session) throw new Error('Please sign in.')
  if (session.expires_at < Date.now() + 60000) {
    const res = await fetch(`${url}/auth/v1/token?grant_type=refresh_token`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: session.refresh_token }),
    })
    const data = await res.json()
    if (!res.ok) {
      clearSession()
      throw new Error('Your session expired. Please sign in again.')
    }
    session = { ...data, expires_at: Date.now() + data.expires_in * 1000 }
    sessionStorage.setItem(SESSION, JSON.stringify(session))
  }
  const response = await fetch(`${url}/functions/v1/scheduling-api`, {
    method: 'POST',
    headers: {
      apikey: key,
      Authorization: `Bearer ${session!.access_token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action, args, workspace: currentWorkspace() }),
  })
  const data = await response.json()
  if (!response.ok || data.error)
    throw new Error(data.error || `Server returned ${response.status}.`)
  return data
}

export async function publicRequest(action: string, args: unknown[] = []): Promise<ApiResponse> {
  const response = await fetch(`${url}/functions/v1/scheduling-api`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, args, workspace: currentWorkspace() }),
  })
  const data = await response.json()
  if (!response.ok || data.error) throw new Error(data.error || 'Request failed.')
  return data
}
