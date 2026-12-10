import { useSyncExternalStore } from 'react'
import type { DB } from './types'
import { seed } from './seed'
import { backendSession, request } from './api'
const initial = seed(Date.now())
initial.users.forEach((u) => {
  u.password = null
})
let snap = {
  db: initial,
  now: Date.now(),
  revision: 0,
  connected: false,
  error: '',
  agent: null as unknown,
}
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((fn) => fn())
export const getSnapshot = () => snap
export const getDB = () => snap.db
export const clock = (db: DB = snap.db) => Date.now() + db.demo.clockOffset
export function subscribe(fn: () => void) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export function receive(data: Awaited<ReturnType<typeof request>>) {
  snap = {
    ...snap,
    db: data.db || snap.db,
    revision: data.revision ?? snap.revision,
    agent: data.agent ?? snap.agent,
    now: Date.now() + (data.db || snap.db).demo.clockOffset,
    connected: true,
    error: '',
  }
  emit()
}
export async function refresh() {
  if (!backendSession()) return
  try {
    receive(await request('snapshot'))
  } catch (e) {
    snap = { ...snap, connected: false, error: String(e instanceof Error ? e.message : e) }
    emit()
  }
}
export async function freshSeed() {
  receive(await request('resetDemo'))
}
export function useStore() {
  return useSyncExternalStore(subscribe, getSnapshot)
}
setInterval(() => {
  if (backendSession()) void refresh()
}, 10000)
if (backendSession()) void refresh()
