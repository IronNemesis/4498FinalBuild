import type { DB, Lesson } from './domain/types.ts'
import {
  checkFree,
  instructors,
  isOpen,
  holds,
  preferenceMismatches,
  lessonsOnDay,
  instructorIds,
} from './domain/rules.ts'
import { DAY } from './domain/time.ts'
import type { Proposal } from './agent-types.ts'
export function candidatesFor(db: DB, lesson: Lesson) {
  const excluded = new Set(
    lesson.releases
      .filter((r) => r.reason === 'Instructor declined' || r.reason === 'Not accepted in time')
      .map((r) => r.instructorId),
  )
  return instructors(db)
    .filter(
      (u) =>
        !excluded.has(u.id) &&
        !holds(lesson, u.id) &&
        checkFree(db, u, lesson.start, lesson.end, lesson.id).ok,
    )
    .map((u) => ({
      id: u.id,
      name: u.name,
      preferences: u.preferences,
      dailyCount: lessonsOnDay(db, u.id, lesson.start, lesson.id),
      last30Days: db.lessons.filter(
        (l) =>
          !l.cancelled &&
          holds(l, u.id) &&
          l.start < lesson.start &&
          l.start >= lesson.start - 30 * DAY,
      ).length,
      mismatches: preferenceMismatches(db, u, lesson),
      previousClients: lesson.clients
        .filter((c) =>
          db.lessons.some(
            (l) =>
              l.id !== lesson.id &&
              !l.cancelled &&
              l.end < lesson.start &&
              instructorIds(l).includes(u.id) &&
              l.clients.some(
                (pc) =>
                  pc.firstName.toLowerCase() === c.firstName.toLowerCase() &&
                  pc.lastName.toLowerCase() === c.lastName.toLowerCase(),
              ),
          ),
        )
        .map((c) => `${c.firstName} ${c.lastName} (name match; manager must confirm identity)`),
    }))
}
export function validateProposal(db: DB, lesson: Lesson, proposal: Proposal) {
  if (!proposal || !Array.isArray(proposal.recommendations) || typeof proposal.summary !== 'string')
    throw new Error('The model returned an invalid proposal. No action was taken.')
  const eligible = new Set(candidatesFor(db, lesson).map((c) => c.id)),
    slots = new Set(lesson.positions.filter(isOpen).map((p) => p.id))
  const seen = new Set<string>(),
    positions = new Set<string>()
  for (const r of proposal.recommendations) {
    if (
      !eligible.has(r.instructorId) ||
      !slots.has(r.positionId) ||
      seen.has(r.instructorId) ||
      positions.has(r.positionId) ||
      typeof r.reason !== 'string' ||
      !r.reason.trim()
    )
      throw new Error('The proposal failed server eligibility validation. No assignment was made.')
    seen.add(r.instructorId)
    positions.add(r.positionId)
  }
  return proposal
}

/** Transport keys make multiple recommendations for one position impossible in the response schema. */
export function normalizeProposal(value: unknown): Proposal {
  if (!value || typeof value !== 'object') throw new Error('Invalid proposal.')
  const input = value as Record<string, unknown>
  if (
    !input.recommendations ||
    typeof input.recommendations !== 'object' ||
    Array.isArray(input.recommendations)
  )
    throw new Error('Invalid staffing choices.')
  const recommendations = Object.entries(input.recommendations).flatMap(([positionId, choice]) =>
    choice === null ? [] : [{ ...(choice as Record<string, unknown>), positionId }],
  )
  return { ...input, recommendations } as Proposal
}
