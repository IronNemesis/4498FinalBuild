import {
  reviewGroups,
  practiceCase,
  lessonOptionLabel,
} from '../../../supabase/functions/_shared/presentation'
// UC-15 View Owner Dashboard
import { useMemo, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  CalendarDays,
  CircleCheck,
  Hand,
  Hourglass,
  Siren,
  TrendingUp,
  TriangleAlert,
  UserCog,
  X,
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useStore } from '../../domain/store'
import {
  activeInstructors,
  checkFree,
  freeInstructorsFor,
  holds,
  instructorsRequired,
  isUpcoming,
  lessonStatus,
  openCount,
  withinAvailability,
} from '../../domain/rules'
import {
  DAY,
  DAY_SHORT,
  HOUR,
  addDays,
  dayKey,
  fmtDate,
  fmtDateLong,
  fmtDateTime,
  fmtDuration,
  fromDayKey,
} from '../../domain/time'
import { Alert, Countdown, Empty, LessonRow } from '../../components/ui'
import { initials } from '../../components/initials'
import type { Lesson } from '../../domain/types'

export default function Dashboard() {
  const { db, now } = useStore()
  const nav = useNavigate()
  const open = (l: Lesson) => nav(`/lesson/${l.id}`)
  const [from, setFrom] = useState(dayKey(now))
  const [to, setTo] = useState(dayKey(addDays(now, 6)))
  const [focus, setFocus] = useState('')

  const upcoming = db.lessons.filter((l) => isUpcoming(l, now)).sort((a, b) => a.start - b.start)
  const windowMs = db.settings.alertWindowHours * HOUR
  const alerts = upcoming.filter(
    (l) => openCount(l) > 0 && l.missingFields.length === 0 && l.start - now <= windowMs,
  )
  const unassigned = upcoming.filter((l) => lessonStatus(l, now) === 'Unassigned')
  const awaiting = upcoming
    .filter((l) => l.positions.some((p) => p.state === 'assigned'))
    .sort((a, b) => minDeadline(a) - minDeadline(b))
  const available = upcoming.filter((l) => lessonStatus(l, now) === 'Available')
  const { normal: review, practice: practiceReview } = reviewGroups(upcoming)
  const failed = upcoming.filter(
    (l) =>
      l.positions.some((p) => p.notificationFailed && p.instructorId) || l.fareHarborNotUpdated,
  )

  const rangeStart = fromDayKey(from)
  const rangeEnd = fromDayKey(to) + DAY
  const days = useMemo(() => {
    const out: number[] = []
    for (let d = rangeStart; d < rangeEnd && out.length < 31; d = addDays(d, 1)) out.push(d)
    return out
  }, [rangeStart, rangeEnd])

  const inst = activeInstructors(db)
  const workload = inst
    .map((u) => ({
      u,
      n: db.lessons.filter(
        (l) => !l.cancelled && holds(l, u.id) && l.start >= rangeStart && l.start < rangeEnd,
      ).length,
    }))
    .sort((a, b) => b.n - a.n)
  const maxLoad = Math.max(1, ...workload.map((w) => w.n))

  const demand = days.map((d) => {
    const ls = db.lessons.filter((l) => !l.cancelled && dayKey(l.start) === dayKey(d))
    const need = ls.reduce((s, l) => s + instructorsRequired(l.groupSize), 0)
    // An instructor counts as available that day if they have any weekly availability on that weekday and have not called out.
    const avail = inst.filter(
      (u) =>
        u.availability[new Date(d).getDay()].length > 0 &&
        !db.callOuts.some((c) => c.instructorId === u.id && c.dates.includes(dayKey(d))),
    ).length
    return { d, need, avail, lessons: ls.length }
  })
  const maxBar = Math.max(1, ...demand.map((x) => Math.max(x.need, x.avail)))
  const focusUser = inst.find((u) => u.id === focus)

  const jump = (id: string) =>
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">{fmtDateLong(now)}</div>
          <h1>Dashboard</h1>
          <p>What needs attention, how work is spread, and upcoming demand.</p>
        </div>
        <div className="page-actions">
          <Link className="btn" to="/calendar">
            <CalendarDays size={16} /> Calendar
          </Link>
          <Link className="btn primary" to="/assign">
            <UserCog size={16} /> Assign lessons{unassigned.length ? ` (${unassigned.length})` : ''}
          </Link>
        </div>
      </div>

      <div className="kpis">
        <Kpi
          label="Need an instructor soon"
          n={alerts.length}
          sub={`Starting within ${db.settings.alertWindowHours} h`}
          icon={Siren}
          alert={alerts.length > 0}
          tone="ok"
          onClick={() => jump('attention')}
        />
        <Kpi
          label="Unassigned"
          n={unassigned.length}
          sub="Waiting for you to assign"
          icon={UserCog}
          tone="unassigned"
          onClick={() => nav('/assign')}
        />
        <Kpi
          label="Awaiting acceptance"
          n={awaiting.length}
          sub="Assigned, not yet accepted"
          icon={Hourglass}
          tone="assigned"
          onClick={() => jump('awaiting')}
        />
        <Kpi
          label="Open to claim"
          n={available.length}
          sub="On the Available list"
          icon={Hand}
          tone="available"
          onClick={() => jump('available')}
        />
      </div>

      <div className="card" id="attention">
        <div className="card-head">
          <div>
            <h2>
              <Siren size={17} className={alerts.length ? 'danger' : ''} /> Needs an instructor soon
            </h2>
            <div className="sub">
              Lessons with an open position starting within your {db.settings.alertWindowHours}-hour
              alert window
            </div>
          </div>
          {alerts.length > 0 && <span className="badge b-red">{alerts.length} to cover</span>}
        </div>
        {alerts.length === 0 ? (
          <Alert kind="ok">All lessons inside the alert window are covered.</Alert>
        ) : (
          <div className="lesson-list">
            {alerts.map((l) => {
              const free = freeInstructorsFor(db, l).length
              return (
                <LessonRow
                  key={l.id}
                  lesson={l}
                  urgent
                  onClick={() => open(l)}
                  extra={
                    <span className="text-danger bold">
                      Starts in {fmtDuration(l.start - now)} · {openCount(l)} open position
                      {openCount(l) > 1 ? 's' : ''} ·{' '}
                      {free === 0
                        ? 'no instructors free – reschedule with the client'
                        : `${free} instructor${free > 1 ? 's' : ''} free`}
                    </span>
                  }
                />
              )
            })}
          </div>
        )}
      </div>

      {(review.length > 0 || failed.length > 0) && (
        <div className="card">
          <div className="card-head">
            <h2>
              <TriangleAlert size={17} /> Problems to check
            </h2>
            <span className="count">{review.length + failed.length}</span>
          </div>
          <div className="stack-sm">
            {review.map((l) => (
              <Alert key={l.id} kind="warn">
                Booking #{l.bookingNumber} ({fmtDate(l.start)}) is missing:{' '}
                {l.missingFields.join(', ')}. <Link to={`/lesson/${l.id}`}>Review</Link>
              </Alert>
            ))}
            {failed.map((l) => (
              <Alert key={l.id} kind="error">
                {l.fareHarborNotUpdated
                  ? `FareHarbor not updated for booking #${l.bookingNumber} – make the change in FareHarbor.`
                  : `Notification failed for booking #${l.bookingNumber} – call the instructor.`}{' '}
                <Link to={`/lesson/${l.id}`}>Open</Link>
              </Alert>
            ))}
          </div>
        </div>
      )}

      {practiceReview.length > 0 && (
        <details className="card">
          <summary>
            Practice exceptions ({practiceReview.length}) — deliberately incomplete demo data
          </summary>
          <p className="muted small">
            These are grading exercises, not failed real FareHarbor imports. A missing meeting
            location remains blocked until corrected; it is never guessed.
          </p>
          <div className="stack-sm">
            {practiceReview.map((l) => (
              <div key={l.id} className="row">
                <span>
                  {practiceCase(l)} · {lessonOptionLabel(l)} · Missing: {l.missingFields.join(', ')}
                </span>
                <Link className="btn sm" to={`/lesson/${l.id}`}>
                  Open exercise
                </Link>
              </div>
            ))}
          </div>
        </details>
      )}

      <div className="grid grid-3">
        <StatusList
          id="unassigned"
          title="Unassigned"
          count={unassigned.length}
          empty="Nothing to assign."
          icon={UserCog}
        >
          {unassigned.slice(0, 6).map((l) => (
            <LessonRow key={l.id} lesson={l} onClick={() => nav(`/assign?lesson=${l.id}`)} />
          ))}
        </StatusList>
        <StatusList
          id="awaiting"
          title="Awaiting acceptance"
          count={awaiting.length}
          empty="No assignments waiting."
          icon={Hourglass}
        >
          {awaiting.slice(0, 6).map((l) => (
            <LessonRow
              key={l.id}
              lesson={l}
              onClick={() => open(l)}
              extra={
                <span className="muted">
                  Deadline in <Countdown to={minDeadline(l)} />
                </span>
              }
            />
          ))}
        </StatusList>
        <StatusList
          id="available"
          title="Open to claim"
          count={available.length}
          empty="No open lessons."
          icon={Hand}
        >
          {available.slice(0, 6).map((l) => (
            <LessonRow key={l.id} lesson={l} onClick={() => open(l)} />
          ))}
        </StatusList>
      </div>

      <div className="card">
        <div className="card-head">
          <div>
            <h2>
              <TrendingUp size={17} /> Workload and demand
            </h2>
            <div className="sub">
              {fmtDate(rangeStart)} – {fmtDate(rangeEnd - 1)}
            </div>
          </div>
          <div className="row tight end">
            <label className="field">
              From
              <input
                type="date"
                value={from}
                onChange={(e) => e.target.value && setFrom(e.target.value)}
              />
            </label>
            <label className="field">
              To
              <input
                type="date"
                value={to}
                min={from}
                onChange={(e) => e.target.value && setTo(e.target.value)}
              />
            </label>
          </div>
        </div>
        <div className="grid grid-2" style={{ gap: 32 }}>
          <div>
            <div className="section-title">Lessons per instructor · click a name for details</div>
            <div className="bars">
              {workload.map(({ u, n }) => (
                <button
                  key={u.id}
                  className={`bar-row ${focus === u.id ? 'on' : ''}`}
                  onClick={() => setFocus(focus === u.id ? '' : u.id)}
                >
                  <span className="nowrap" style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {u.name}
                  </span>
                  <span className="bar-track">
                    <span
                      className="bar-fill"
                      style={{ display: 'block', width: `${(n / maxLoad) * 100}%` }}
                    />
                  </span>
                  <span className="n">{n}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <div className="section-title">Instructors needed vs available</div>
            <div
              className="demand"
              style={{
                gridTemplateColumns: `repeat(${Math.min(days.length, 14)}, minmax(0, 1fr))`,
              }}
            >
              {demand.slice(0, 14).map((x) => {
                const short = x.need > x.avail
                return (
                  <div
                    key={x.d}
                    className={`demand-col ${short ? 'short' : ''}`}
                    title={`${fmtDate(x.d)}: ${x.need} needed, ${x.avail} available, ${x.lessons} lessons`}
                  >
                    <div className="demand-bars">
                      <div
                        className={short ? 'bar-short' : 'bar-need'}
                        style={{ height: `${(x.need / maxBar) * 100}%` }}
                      />
                      <div
                        className="bar-avail"
                        style={{ height: `${(x.avail / maxBar) * 100}%` }}
                      />
                    </div>
                    <b>
                      {x.need}/{x.avail}
                    </b>
                    <span>{DAY_SHORT[new Date(x.d).getDay()]}</span>
                    <span>{new Date(x.d).getDate()}</span>
                  </div>
                )
              })}
            </div>
            <div className="legend mt">
              <span>
                <i className="bar-need" /> Needed
              </span>
              <span>
                <i className="bar-avail" /> Available
              </span>
              <span>
                <i className="bar-short" /> More needed than available
              </span>
            </div>
          </div>
        </div>
        {focusUser && (
          <div className="note mt-lg">
            <div className="row">
              <span className="avatar">{initials(focusUser.name)}</span>
              <div className="flex-1">
                <b>{focusUser.name}</b>
                <div className="tiny muted">
                  {focusUser.email} · {focusUser.phone}
                </div>
              </div>
              <button className="icon-btn" onClick={() => setFocus('')} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="small mt">
              <span className="muted">Weekly availability: </span>
              {focusUser.availability
                .map((r, i) =>
                  r.length
                    ? `${DAY_SHORT[i]} ${r.map((x) => `${x.start}–${x.end}`).join(', ')}`
                    : null,
                )
                .filter(Boolean)
                .join(' · ') || 'None entered'}
            </div>
            <div className="lesson-list mt">
              {db.lessons
                .filter(
                  (l) =>
                    !l.cancelled &&
                    holds(l, focusUser.id) &&
                    l.start >= rangeStart &&
                    l.start < rangeEnd,
                )
                .sort((a, b) => a.start - b.start)
                .map((l) => (
                  <LessonRow
                    key={l.id}
                    lesson={l}
                    onClick={() => open(l)}
                    extra={
                      !withinAvailability(focusUser, l.start, l.end) ||
                      !checkFree(db, focusUser, l.start, l.end, l.id).ok ? (
                        <span className="badge b-red">Outside availability</span>
                      ) : undefined
                    }
                  />
                ))}
            </div>
          </div>
        )}
      </div>
      <p className="tiny faint">Updated {fmtDateTime(now)}</p>
    </div>
  )
}

function Kpi({
  label,
  n,
  sub,
  icon: Icon,
  tone,
  alert,
  onClick,
}: {
  label: string
  n: number
  sub: string
  icon: LucideIcon
  tone: string
  alert?: boolean
  onClick: () => void
}) {
  return (
    <button type="button" className={`kpi ${alert ? 'alert' : ''}`} onClick={onClick}>
      <span className="kpi-top">
        {label}
        <span className={`kpi-ico ${alert ? '' : `t-${tone}`}`}>
          <Icon size={16} />
        </span>
      </span>
      <span className="kpi-n">{n}</span>
      <span className="kpi-sub">{sub}</span>
    </button>
  )
}

function minDeadline(l: Lesson) {
  return Math.min(
    ...l.positions.filter((p) => p.state === 'assigned').map((p) => p.deadline ?? Infinity),
  )
}

function StatusList({
  id,
  title,
  count,
  empty,
  icon,
  children,
}: {
  id: string
  title: string
  count: number
  empty: string
  icon: LucideIcon
  children: ReactNode
}) {
  const Icon = icon
  return (
    <div className="card" id={id}>
      <div className="card-head">
        <h2>
          <Icon size={17} /> {title}
        </h2>
        <span className="count">{count}</span>
      </div>
      {count === 0 ? (
        <Empty icon={CircleCheck}>{empty}</Empty>
      ) : (
        <div className="lesson-list">{children}</div>
      )}
    </div>
  )
}
