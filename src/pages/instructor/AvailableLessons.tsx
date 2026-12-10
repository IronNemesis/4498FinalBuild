// UC-2 Claim Available Lesson (Priority – Category A, scheduling with conflict/capacity logic)
import { useState } from 'react'
import { Hand, MousePointerClick, Palmtree } from 'lucide-react'
import { useMe } from '../../auth'
import { useStore } from '../../domain/store'
import {
  checkFree,
  freeInstructorsFor,
  instructorIds,
  isUpcoming,
  preferenceMismatches,
  userById,
} from '../../domain/rules'
import { claimLesson } from '../../domain/ops'
import { fmtDate, fmtDuration, fmtRange } from '../../domain/time'
import { Alert, Empty, LessonRow, useResultToast, revealDetail } from '../../components/ui'
import type { Lesson, Result } from '../../domain/types'

export default function AvailableLessons() {
  const me = useMe()
  const { db, now } = useStore()
  const toast = useResultToast()
  const [sel, setSel] = useState<{ id: string; start: number; end: number } | null>(null)
  const [r, setR] = useState<Result | null>(null)

  const allAvailable = db.lessons
    .filter((l) => isUpcoming(l, now) && l.positions.some((p) => p.state === 'available'))
    .sort((a, b) => a.start - b.start)
  const mine = allAvailable.filter((l) => freeInstructorsFor(db, l).some((u) => u.id === me.id))
  const notFree = allAvailable.filter((l) => !mine.includes(l))
  const selected = sel ? db.lessons.find((l) => l.id === sel.id) : undefined

  const claim = async () => {
    if (!sel) return
    const res = await claimLesson(sel.id, me.id, { start: sel.start, end: sel.end })
    setR(res)
    if (res.ok) toast(res)
    setSel(null)
  }

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Available lessons</h1>
          <p>
            Lessons with no instructor that fit your availability. First to claim it teaches it –
            claiming counts as accepting.
          </p>
        </div>
      </div>
      {r && !r.ok && <Alert kind="error">{r.error}</Alert>}
      {!me.hasSetAvailability && (
        <Alert kind="warn">
          Enter your weekly availability first so we can show lessons you're free for.
        </Alert>
      )}
      <div className="split">
        <div className="card">
          <div className="card-head">
            <h2>
              <Hand size={17} /> You're free for
            </h2>
            <span className="count">{mine.length}</span>
          </div>
          {mine.length === 0 ? (
            <Empty icon={Palmtree}>No open lessons fit your availability right now.</Empty>
          ) : (
            <div className="lesson-list">
              {mine.map((l) => {
                const open = l.positions.filter((p) => p.state === 'available').length
                return (
                  <LessonRow
                    key={l.id}
                    lesson={l}
                    selected={sel?.id === l.id}
                    urgent={l.start - now < 24 * 3_600_000}
                    onClick={() => {
                      setR(null)
                      setSel({ id: l.id, start: l.start, end: l.end })
                      revealDetail()
                    }}
                    extra={
                      <span
                        className={l.start - now < 24 * 3_600_000 ? 'text-danger bold' : 'muted'}
                      >
                        {open} position{open > 1 ? 's' : ''} open · starts in{' '}
                        {fmtDuration(l.start - now)}
                      </span>
                    }
                  />
                )
              })}
            </div>
          )}
          {notFree.length > 0 && (
            <details className="mt">
              <summary className="small muted">
                {notFree.length} other open lesson{notFree.length > 1 ? 's' : ''} you're not free
                for
              </summary>
              <div className="lesson-list mt">
                {notFree.map((l) => {
                  const why = checkFree(db, me, l.start, l.end, l.id)
                  return (
                    <LessonRow
                      key={l.id}
                      lesson={l}
                      extra={
                        <div className="muted">
                          {why.ok
                            ? 'You are already on this lesson.'
                            : why.reason.replace(`${me.name}'s`, 'your').replace(me.name, 'You')}
                        </div>
                      }
                    />
                  )
                })}
              </div>
            </details>
          )}
        </div>
        <div id="detail">
          {selected ? (
            <ClaimPanel
              lesson={selected}
              changed={
                selected.start !== sel!.start || selected.end !== sel!.end || !!selected.cancelled
              }
              onClaim={claim}
            />
          ) : (
            <div className="card">
              <Empty icon={MousePointerClick}>Pick a lesson to see its details and claim it.</Empty>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function ClaimPanel({
  lesson,
  changed,
  onClaim,
}: {
  lesson: Lesson
  changed: boolean
  onClaim: () => void
}) {
  const me = useMe()
  const { db } = useStore()
  const notes = preferenceMismatches(db, me, lesson)
  const others = instructorIds(lesson)
  const open = lesson.positions.filter((p) => p.state === 'available').length
  return (
    <div className="card stack">
      <div>
        <h2>
          {lesson.type} · {fmtDate(lesson.start)}
        </h2>
        <div className="sub small muted">
          {fmtRange(lesson.start, lesson.end)} · {lesson.location}
        </div>
      </div>
      {changed && (
        <Alert kind="warn">
          This lesson was changed in FareHarbor since you opened it. Claiming will be refused –
          reopen it from the list.
        </Alert>
      )}
      {notes.length > 0 && (
        <Alert kind="info">
          Heads up – this lesson doesn't match your preferences (you can still claim it):
          <ul>
            {notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </Alert>
      )}
      <dl className="kv">
        <dt>Group size</dt>
        <dd>
          {lesson.groupSize} · {open} of {lesson.positions.length} instructor position
          {lesson.positions.length > 1 ? 's' : ''} open
        </dd>
        <dt>Clients</dt>
        <dd>
          {lesson.clients.map((c, i) => (
            <div key={i} className="client">
              <span className="initials">
                {`${c.firstName[0] ?? ''}${c.lastName[0] ?? ''}`.toUpperCase() || '?'}
              </span>
              <span>
                {c.firstName} {c.lastName}
                <div className="tiny">
                  Age {c.age ?? '—'} · {c.skillLevel ?? '—'}
                </div>
              </span>
            </div>
          ))}
        </dd>
        <dt>Customer notes</dt>
        <dd>{lesson.customerNotes || <span className="muted">None</span>}</dd>
        {others.length > 0 && (
          <>
            <dt>Teaching with</dt>
            <dd>{others.map((id) => userById(db, id)?.name).join(', ')}</dd>
          </>
        )}
      </dl>
      <button className="btn primary lg" onClick={onClaim}>
        <Hand size={17} /> Claim this lesson
      </button>
    </div>
  )
}
