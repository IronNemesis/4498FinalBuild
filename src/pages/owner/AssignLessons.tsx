// UC-1 Assign Lesson (Priority – Category C, Matching or allocation)
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowUpRight,
  CircleCheck,
  MousePointerClick,
  Repeat2,
  TriangleAlert,
  Undo2,
  UserCog,
  Users,
} from 'lucide-react'
import { useStore } from '../../domain/store'
import {
  acceptanceDeadline,
  activeInstructors,
  checkFree,
  clientNames,
  instructorsRequired,
  isOpen,
  isUpcoming,
  lessonStatus,
  preferenceMismatches,
  repeatClientMatches,
  suggestInstructors,
  userById,
} from '../../domain/rules'
import { assignLesson, openToAvailable } from '../../domain/ops'
import { fmtDate, fmtDateTime, fmtRange } from '../../domain/time'
import { Alert, Empty, LessonRow, StatusBadge, useResultToast } from '../../components/ui'
import type { Lesson, Result } from '../../domain/types'

export default function AssignLessons() {
  const { db, now } = useStore()
  const [params, setParams] = useSearchParams()
  const [includeAvailable, setIncludeAvailable] = useState(false)
  const selectedId = params.get('lesson')

  const list = db.lessons
    .filter((l) => isUpcoming(l, now) && l.missingFields.length === 0)
    .filter((l) =>
      l.positions.some(
        (p) => p.state === 'unassigned' || (includeAvailable && p.state === 'available'),
      ),
    )
    .sort((a, b) => a.start - b.start)

  const selected = selectedId ? db.lessons.find((l) => l.id === selectedId) : undefined

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Assign lessons</h1>
          <p>Unassigned lessons, soonest first. Pick one to see suggested instructors.</p>
        </div>
        <label className="check">
          <input
            type="checkbox"
            checked={includeAvailable}
            onChange={(e) => setIncludeAvailable(e.target.checked)}
          />
          Also show Available lessons
        </label>
      </div>
      <div className="assign-layout">
        <div className="card assign-lesson-list">
          <div className="card-head">
            <h2>
              <UserCog size={17} /> {includeAvailable ? 'Needs an instructor' : 'Unassigned'}
            </h2>
            <span className="count">{list.length}</span>
          </div>
          {list.length === 0 ? (
            <Empty icon={CircleCheck}>Every lesson has an instructor.</Empty>
          ) : (
            <div className="lesson-list">
              {list.map((l) => (
                <LessonRow
                  key={l.id}
                  lesson={l}
                  selected={l.id === selectedId}
                  onClick={() => (setParams({ lesson: l.id }), revealAssignment())}
                />
              ))}
            </div>
          )}
        </div>
        <div className="assign-detail">
          {selectedId && selected ? (
            <AssignPanel key={selected.id} lesson={selected} onDone={() => setParams({})} />
          ) : selectedId ? (
            <div id="detail" className="assign-empty">
              <Alert kind="warn">That lesson no longer exists.</Alert>
            </div>
          ) : (
            <div id="detail" className="card assign-empty">
              <Empty icon={MousePointerClick}>
                Select a lesson to see suggested instructors and assign it.
              </Empty>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function AssignPanel({ lesson, onDone }: { lesson: Lesson; onDone: () => void }) {
  const { db, now } = useStore()
  const toast = useResultToast()
  const [seenVersion, setSeenVersion] = useState(lesson.version)
  const [picks, setPicksRaw] = useState<Record<string, string>>({})
  const setPicks = (p: Record<string, string>) => {
    setPicksRaw(p)
    setConfirmPrefs(false)
  }
  const [repeat, setRepeat] = useState<'yes' | 'no' | null>(null)
  const [confirmPrefs, setConfirmPrefs] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [showAll, setShowAll] = useState(false)

  const status = lessonStatus(lesson, now)
  const changedUnderUs = lesson.version !== seenVersion
  const openPositions = lesson.positions.filter(isOpen)
  const required = instructorsRequired(lesson.groupSize)
  const matches = useMemo(() => repeatClientMatches(db, lesson), [db, lesson])
  const previousIds = repeat === 'yes' ? matches.flatMap((m) => m.instructorIds) : []
  const suggestions = suggestInstructors(db, lesson, previousIds)
  const pickedIds = Object.values(picks).filter(Boolean)
  const mismatchNotes = pickedIds.flatMap((id) => {
    const u = userById(db, id)!
    return preferenceMismatches(db, u, lesson).map((m) => `${u.name} – ${m}`)
  })

  const submit = async () => {
    if (mismatchNotes.length && !confirmPrefs) return
    const r = await assignLesson(lesson.id, picks, seenVersion)
    setResult(r)
    if (r.ok) {
      toast(r)
      onDone()
    } else if (r.code === 'changed') {
      // E3: discard the assignment and show the updated lesson.
      setPicks({})
      setSeenVersion(lesson.version)
    }
  }

  if (lesson.cancelled)
    return (
      <div id="detail" className="card stack assign-context">
        <Alert kind="error">
          This lesson was cancelled ({lesson.cancelled.reason}). Any assignment in progress was
          discarded and it has been removed from the Unassigned lessons.
        </Alert>
        <button className="btn" onClick={onDone}>
          Back to list
        </button>
      </div>
    )

  return (
    <div className="assign-panels">
      <div id="detail" className="stack assign-context">
        <div className="card">
          <div className="card-head">
            <div>
              <h2>
                {lesson.type} · {fmtDate(lesson.start)}
              </h2>
              <div className="sub">
                {fmtRange(lesson.start, lesson.end)} · {lesson.location}
              </div>
            </div>
            <StatusBadge status={status} />
          </div>
          {changedUnderUs && (
            <Alert kind="warn">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                This booking was just changed in FareHarbor. The details below are up to date.
                <button className="btn sm" onClick={() => setSeenVersion(lesson.version)}>
                  Got it
                </button>
              </div>
            </Alert>
          )}
          <dl className="kv">
            <dt>Booking #</dt>
            <dd>{lesson.bookingNumber}</dd>
            <dt>Group size</dt>
            <dd>
              {lesson.groupSize} student{lesson.groupSize > 1 ? 's' : ''}
            </dd>
            <dt>Instructors required</dt>
            <dd>
              <b>{required}</b>{' '}
              <span className="muted small">(one per 5 students, rounded up)</span>
            </dd>
            <dt>Clients</dt>
            <dd>
              <div className="assign-client-grid">
                {lesson.clients.map((c, i) => (
                  <div key={i} className="client">
                    <span className="initials">
                      {`${c.firstName[0] ?? ''}${c.lastName[0] ?? ''}`.toUpperCase() || '?'}
                    </span>
                    <span>
                      {c.firstName} {c.lastName}
                      <div className="tiny">
                        Age {c.age ?? 'not provided'} · {c.skillLevel ?? 'skill not provided'}
                      </div>
                    </span>
                  </div>
                ))}
              </div>
            </dd>
            <dt>Customer notes</dt>
            <dd>{lesson.customerNotes || <span className="muted">None</span>}</dd>
          </dl>
          {required > 1 && (
            <div className="mt">
              <Alert kind="info">
                This group has more than 5 students, so it needs <b>{required} instructors</b>.
                Select an instructor for each position.
              </Alert>
            </div>
          )}
        </div>

        {matches.length > 0 && (
          <div className="card stack-sm">
            <h2 className="ico-text">
              <Repeat2 size={17} className="muted" /> Possible repeat client
            </h2>
            {matches.map((m) => (
              <div key={m.clientName} className="note">
                <b>{m.clientName}</b> matches a past client: {fmtDate(m.lesson.start)}{' '}
                {m.lesson.type} with{' '}
                <b>
                  {m.instructorIds.map((id) => userById(db, id)?.name).join(' & ') ||
                    'no instructor'}
                </b>
                .
                {m.lesson.notes.length > 0 && (
                  <div className="quote">“{m.lesson.notes[m.lesson.notes.length - 1].text}”</div>
                )}
              </div>
            ))}
            <p className="small muted">
              Names are matched by first and last name only – confirm it's the same person.
            </p>
            {repeat == null ? (
              <div className="row">
                <button className="btn primary sm" onClick={() => setRepeat('yes')}>
                  Same client – suggest previous instructor first
                </button>
                <button className="btn sm" onClick={() => setRepeat('no')}>
                  Different person
                </button>
              </div>
            ) : (
              <div className="stack-sm small">
                <div className="row tight">
                  <span className={`badge ${repeat === 'yes' ? 'b-Accepted' : 'b-gray'}`}>
                    {repeat === 'yes' ? 'Confirmed repeat client' : 'Marked as a different person'}
                  </span>
                  <button className="btn ghost sm" onClick={() => setRepeat(null)}>
                    <Undo2 size={14} /> Undo
                  </button>
                </div>
                {repeat === 'yes' &&
                  previousIds
                    .filter((id) => !suggestions.some((s) => s.user.id === id))
                    .map((id) => {
                      const u = userById(db, id)!
                      const why = checkFree(db, u, lesson.start, lesson.end, lesson.id)
                      return (
                        <Alert key={id} kind="warn">
                          Previous instructor {u.name} can't be suggested:{' '}
                          {why.ok ? 'already on this lesson.' : why.reason}
                        </Alert>
                      )
                    })}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card stack assign-instructors">
        <div className="card-head" style={{ marginBottom: 0 }}>
          <div>
            <h2>
              <Users size={17} /> Suggested instructors
            </h2>
            <div className="sub">
              Free at this time with no overlapping lesson · lightest week first
            </div>
          </div>
          <label className="check small">
            <input
              type="checkbox"
              checked={showAll}
              onChange={(e) => setShowAll(e.target.checked)}
            />
            Pick from all instructors
          </label>
        </div>
        {suggestions.length === 0 && !showAll ? (
          <div className="stack">
            <Alert kind="warn">No instructors are available at this lesson's time.</Alert>
            <button
              className="btn primary"
              onClick={async () => {
                toast(await openToAvailable(lesson.id))
                onDone()
              }}
            >
              Open to Available (let any instructor claim it)
            </button>
          </div>
        ) : (
          openPositions.map((p, i) => (
            <div key={p.id} className="pos-box">
              <div className="pos-label">
                Position {lesson.positions.indexOf(p) + 1} of {lesson.positions.length}
                {p.state === 'available' && (
                  <span className="badge b-Available">Currently Available</span>
                )}
              </div>
              {showAll ? (
                <select
                  value={picks[p.id] ?? ''}
                  onChange={(e) => setPicks({ ...picks, [p.id]: e.target.value })}
                >
                  <option value="">Choose an instructor…</option>
                  {activeInstructors(db).map((u) => {
                    const s = suggestions.find((x) => x.user.id === u.id)
                    return (
                      <option
                        key={u.id}
                        value={u.id}
                        disabled={pickedIds.includes(u.id) && picks[p.id] !== u.id}
                      >
                        {u.name} {s ? `(free · ${s.weekCount} this week)` : '(not free)'}
                      </option>
                    )
                  })}
                </select>
              ) : (
                <div className="assign-candidate-grid">
                  {suggestions.map((s) => {
                    const takenElsewhere =
                      pickedIds.includes(s.user.id) && picks[p.id] !== s.user.id
                    if (takenElsewhere) return null
                    const on = picks[p.id] === s.user.id
                    return (
                      <label key={s.user.id} className={`suggest ${on ? 'on' : ''}`}>
                        <input
                          type="radio"
                          name={`pos-${i}`}
                          checked={on}
                          onChange={() => setPicks({ ...picks, [p.id]: s.user.id })}
                        />
                        <div className="flex-1">
                          <div className="row tight">
                            <span className="name">{s.user.name}</span>
                            {s.previous && (
                              <span className="badge b-blue">Previous instructor</span>
                            )}
                            <span className="badge b-gray">
                              {s.weekCount} lesson{s.weekCount === 1 ? '' : 's'} this week
                            </span>
                          </div>
                          <div className="tiny muted" style={{ marginTop: 2 }}>
                            Prefers {s.user.preferences.ageGroups.join(', ')} ·{' '}
                            {s.user.preferences.skillLevels.join(', ')} · max{' '}
                            {s.user.preferences.maxLessonsPerDay}/day
                          </div>
                          {s.mismatches.map((m) => (
                            <div key={m} className="warnline">
                              <TriangleAlert size={12} /> {m}
                            </div>
                          ))}
                        </div>
                      </label>
                    )
                  })}
                </div>
              )}
            </div>
          ))
        )}

        {mismatchNotes.length > 0 && (
          <Alert kind="warn">
            A selected instructor's preferences don't fit this lesson:
            <ul>
              {mismatchNotes.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <label className="check mt">
              <input
                type="checkbox"
                checked={confirmPrefs}
                onChange={(e) => setConfirmPrefs(e.target.checked)}
              />{' '}
              Assign anyway
            </label>
          </Alert>
        )}
        {result && !result.ok && <Alert kind="error">{result.error}</Alert>}
        {(suggestions.length > 0 || showAll) && (
          <div className="row">
            <button
              className="btn primary"
              disabled={!pickedIds.length || (mismatchNotes.length > 0 && !confirmPrefs)}
              onClick={submit}
            >
              <UserCog size={16} />
              Assign{pickedIds.length > 1 ? ` ${pickedIds.length} instructors` : ''}
            </button>
            {pickedIds.length > 0 && pickedIds.length < openPositions.length && (
              <span className="small muted">
                {openPositions.length - pickedIds.length} position(s) will stay open.
              </span>
            )}
            <button
              className="btn ghost right"
              onClick={async () => {
                toast(await openToAvailable(lesson.id))
                onDone()
              }}
            >
              Open to Available instead
            </button>
          </div>
        )}
        <div className="divider" style={{ margin: 0 }} />
        <p className="tiny muted">
          After assigning, each instructor receives an in-app request and must accept by{' '}
          {fmtDateTime(acceptanceDeadline(lesson.start, now))}
          {lesson.start - now > 24 * 3_600_000
            ? ' (24 hours before the start)'
            : ' (late assignment: 2 hours to accept)'}{' '}
          or the lesson is released. Clients: {clientNames(lesson)}.{' '}
          <Link to={`/lesson/${lesson.id}`} className="ico-text">
            Full lesson details <ArrowUpRight size={13} />
          </Link>
        </p>
      </div>
    </div>
  )
}

function revealAssignment() {
  if (window.innerWidth >= 900) return
  setTimeout(
    () => document.getElementById('detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    60,
  )
}
