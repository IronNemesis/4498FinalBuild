// Sign-in session (UC-18 / UC-19). Kept per browser tab in sessionStorage, so two tabs
// can be signed in as two different people (e.g. the owner and an instructor).
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { clearSession } from './domain/api'
import { useStore } from './domain/store'
import type { User } from './domain/types'

const KEY = 'ccss-session'
const IDLE_MS = 30 * 60_000 // UC-19 A1: sign out after 30 minutes of inactivity

interface Session {
  userId: string
  lastActive: number
}

interface AuthCtx {
  user: User | null
  signIn: (userId: string) => void
  signOut: (reason?: string) => void
  notice: string | null
}

const Ctx = createContext<AuthCtx>(null!)

function readSession(): Session | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(KEY) || 'null') as Session | null
    if (s && Date.now() - s.lastActive < IDLE_MS) return s // UC-18 A2: still signed in
  } catch {
    /* ignore */
  }
  return null
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { db } = useStore()
  const [session, setSession] = useState<Session | null>(readSession)
  const [notice, setNotice] = useState<string | null>(null)

  const signIn = useCallback((userId: string) => {
    const s = { userId, lastActive: Date.now() }
    sessionStorage.setItem(KEY, JSON.stringify(s))
    setSession(s)
    setNotice(null)
  }, [])

  const signOut = useCallback((reason?: string) => {
    sessionStorage.removeItem(KEY)
    clearSession()
    setSession(null)
    setNotice(reason ?? null)
  }, [])

  // Track activity; end the session after the idle period.
  useEffect(() => {
    if (!session) return
    const touch = () => {
      const s = { ...session, lastActive: Date.now() }
      sessionStorage.setItem(KEY, JSON.stringify(s))
    }
    const events = ['click', 'keydown', 'touchstart']
    events.forEach((e) => window.addEventListener(e, touch))
    const timer = setInterval(() => {
      const s = readSession()
      if (!s) signOut('You were signed out after 30 minutes of inactivity.')
    }, 30_000)
    return () => {
      events.forEach((e) => window.removeEventListener(e, touch))
      clearInterval(timer)
    }
  }, [session, signOut])

  const user = session ? (db.users.find((u) => u.id === session.userId) ?? null) : null
  // An account made inactive while signed in loses access.
  useEffect(() => {
    if (session && user && !user.active)
      signOut('Your account has been made inactive. Contact the owner.')
  }, [session, user, signOut])

  return (
    <Ctx.Provider value={{ user: user && user.active ? user : null, signIn, signOut, notice }}>
      {children}
    </Ctx.Provider>
  )
}

export const useAuth = () => useContext(Ctx)

export function useMe(): User {
  const { user } = useAuth()
  return user!
}
