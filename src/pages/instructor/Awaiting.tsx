// UC-7 Accept Assigned Lesson
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCheck,
  CircleCheck,
  Inbox,
  Palmtree,
  Sun,
  Users,
} from 'lucide-react'
import { useMe } from '../../auth'
import { useStore } from '../../domain/store'
import { holds, instructorIds, userById } from '../../domain/rules'
import { declineLesson, acceptAll, acceptLesson } from '../../domain/ops'
import { DAY, dayKey, fmtDate, fmtDateLong, fmtDateTime, fmtRange } from '../../domain/time'
import {
  Alert,
  Countdown,
  Empty,
  LessonRow,
  useResultToast,
  revealDetail,
} from '../../components/ui'
import type { Lesson, Result } from '../../domain/types'

export default function Awaiting() {
  const me = useMe()
  const nav = useNavigate()
  const { db, now } = useStore()
  const toast = useResultToast()
  const [sel, setSel] = useState<string | null>(null)
  const [r, setR] = useState<Result | null>(null)

  const myPos = (l: Lesson) =>
    l.positions.find((p) => p.instructorId === me.id && p.state === 'assigned')
  const awaiting = db.lessons
    .filter((l) => !l.cancelled && myPos(l))
    .sort((a, b) => (myPos(a)!.deadline ?? 0) - (myPos(b)!.deadline ?? 0))
  const released = db.lessons.filter(
    (l) =>
      l.releases.some((x) => x.instructorId === me.id && now - x.at < 3 * DAY) && l.start > now,
  )
  const next = db.lessons
    .filter(
      (l) =>
        !l.cancelled &&
        l.start > now &&
        l.positions.some((p) => p.instructorId === me.id && p.state === 'accepted'),
    )
    .sort((a, b) => a.start - b.start)
    .slice(0, 4)
  const selected = awaiting.find((l) => l.id === sel)

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">{fmtDateLong(now)}</div>
          <h1>Hi {me.name.split(' ')[0]}</h1>
          <p>
            Accept your assigned lessons at least 24 hours before they start, or they are offered to
            other instructors.
          </p>
        </div>
        {awaiting.length > 1 && (
          <button
            className="btn primary"
            onClick={async () => (toast(await acceptAll(me.id)), setSel(null))}
          >
            <CheckCheck size={16} /> Accept all ({awaiting.length})
          </button>
        )}
      </div>
      {r && !r.ok && (
        <Alert kind="error">
          {r.error}
          {r.code === 'released' && (
            <>
              {' '}
              <Link to="/available" className="ico-text">
                See Available lessons you're free for <ArrowRight size={13} />
              </Link>
            </>
          )}
        </Alert>
      )}
      {released.map((l) => (
        <Alert key={l.id} kind="warn">
          Your {fmtDate(l.start)} {l.type} was{' '}
          {l.releases.find((x) => x.instructorId === me.id)!.reason === 'Not accepted in time'
            ? 'released because it was not accepted 24 hours ahead'
            : 'removed from your schedule'}
          .
        </Alert>
      ))}
      {selected && (
        <div className="row">
          <button
            className="btn"
            onClick={async () => {
              toast(await declineLesson(selected.id, me.id))
              setSel(null)
            }}
          >
            Decline selected assignment
          </button>
        </div>
      )}
      <div className="split">
        <div className="card">
          <div className="card-head">
            <h2>
              <Inbox size={17} /> Awaiting your acceptance
            </h2>
            <span className="count">{awaiting.length}</span>
          </div>
          {awaiting.length === 0 ? (
            <Empty icon={CircleCheck}>Nothing waiting – you're all caught up.</Empty>
          ) : (
            <div className="lesson-list">
              {awaiting.map((l) => (
                <LessonRow
                  key={l.id}
                  lesson={l}
                  selected={l.id === sel}
                  onClick={() => (setSel(l.id), revealDetail())}
                  extra={
                    <span className="muted">
                      Accept within <Countdown to={myPos(l)!.deadline!} />
                    </span>
                  }
                />
              ))}
            </div>
          )}
        </div>
        <div className="stack" id="detail">
          {selected ? (
            <AcceptPanel
              lesson={selected}
              onAccept={async () => {
                const res = await acceptLesson(selected.id, me.id)
                setR(res)
                if (res.ok) {
                  toast(res)
                  setSel(null)
                }
              }}
            />
          ) : (
            <div className="card">
              <div className="card-head">
                <h2>
                  <CalendarDays size={17} /> Your next lessons
                </h2>
              </div>
              {next.length === 0 ? (
                <Empty icon={Palmtree}>No accepted lessons coming up.</Empty>
              ) : (
                <div className="lesson-list">
                  {next.map((l) => (
                    <LessonRow
                      key={l.id}
                      lesson={l}
                      me={me.id}
                      onClick={() => nav(`/lesson/${l.id}`)}
                    />
                  ))}
                </div>
              )}
              <div className="row mt">
                <Link className="btn" to="/calendar">
                  <CalendarDays size={16} /> Calendar
                </Link>
                <Link className="btn" to={`/day/${dayKey(now)}`}>
                  <Sun size={16} /> Today's schedule
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function AcceptPanel({ lesson, onAccept }: { lesson: Lesson; onAccept: () => void }) {
  const me = useMe()
  const { db } = useStore()
  const p = lesson.positions.find((x) => x.instructorId === me.id)!
  const others = instructorIds(lesson).filter((id) => id !== me.id)
  const changes = lesson.changes.filter(
    (c) => c.by === 'FareHarbor' && p.assignedAt != null && c.at > p.assignedAt,
  )
  const sameDay = db.lessons.filter(
    (l) =>
      !l.cancelled &&
      dayKey(l.start) === dayKey(lesson.start) &&
      l.id !== lesson.id &&
      holds(l, me.id),
  )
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
      {changes.length > 0 && (
        <Alert kind="warn">
          This lesson changed after it was assigned to you:
          <ul>
            {changes.map((c, i) => (
              <li key={i}>
                {c.field}: <s>{c.old}</s> → <b>{c.new}</b>
              </li>
            ))}
          </ul>
        </Alert>
      )}
      <dl className="kv">
        <dt>Accept by</dt>
        <dd>
          {fmtDateTime(p.deadline!)} (<Countdown to={p.deadline!} />)
        </dd>
        <dt>Group size</dt>
        <dd>{lesson.groupSize}</dd>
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
        <dt>Other instructor</dt>
        <dd>
          {others.length ? (
            others.map((id) => userById(db, id)?.name).join(', ')
          ) : (
            <span className="muted">None</span>
          )}
        </dd>
        <dt>Your other lessons that day</dt>
        <dd>
          {sameDay.length ? (
            sameDay.map((l) => `${fmtRange(l.start, l.end)} ${l.type}`).join(' · ')
          ) : (
            <span className="muted">None</span>
          )}
        </dd>
      </dl>
      <div className="row">
        <button className="btn primary lg" onClick={onAccept}>
          <Check size={17} /> Accept lesson
        </button>
        <Link className="btn lg" to={`/day/${dayKey(lesson.start)}`}>
          <Users size={16} /> Who's working that day?
        </Link>
      </div>
      <p className="tiny muted">
        Assigned lessons can't be declined. If you can't make it, call Justin – he'll record a
        call-out and find coverage.
      </p>
    </div>
  )
}
