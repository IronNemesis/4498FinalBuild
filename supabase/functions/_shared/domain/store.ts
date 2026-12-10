import type { DB } from './types.ts'
import { runScheduler } from './scheduler.ts'
let current: DB
export function commit<T>(fn: (draft: DB, now: number) => T): T {
  const draft = structuredClone(current)
  const now = Date.now() + draft.demo.clockOffset
  const result = fn(draft, now)
  runScheduler(draft, now)
  current = draft
  return result
}
/** Synchronous operations: never keep this context across an await. */
export function withDatabase<T>(db: DB, fn: () => T): { db: DB; result: T } {
  current = structuredClone(db)
  const result = fn()
  return { db: current, result }
}
