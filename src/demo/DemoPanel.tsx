import { useAuth } from '../auth'
// Prototype-only controls: stand in for FareHarbor, the email system, and the passage of time.
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  CalendarClock,
  Dices,
  FastForward,
  FlaskConical,
  Inbox,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { freshSeed, useStore } from '../domain/store'
import {
  advanceClock,
  cancelBookingFromFareHarbor,
  changeBooking,
  clearOutbox,
  importBooking,
  resetClock,
  setAlertWindow,
  setBounce,
  setDemoFlag,
  type BookingInput,
} from '../domain/ops'
import {
  LESSON_TYPES,
  LOCATIONS,
  SKILL_LEVELS,
  type Client,
  type Lesson,
  type LessonType,
  type SkillLevel,
} from '../domain/types'
import {
  DAY,
  HOUR,
  addDays,
  dayKey,
  fmtDateTime,
  fmtDuration,
  startOfDay,
  toHM,
} from '../domain/time'
import { Alert, Tabs, useResultToast } from '../components/ui'
import { lessonStatus } from '../domain/rules'

type Tab = 'time' | 'fareharbor' | 'outbox' | 'settings'

const FIRST = [
  'Sam',
  'Riley',
  'Avery',
  'Jamie',
  'Quinn',
  'Rowan',
  'Skyler',
  'Parker',
  'Emery',
  'Reese',
  'Hayden',
  'Logan',
]
const LAST = [
  'Castillo',
  'Harper',
  'Ito',
  'Mendoza',
  'Novak',
  'Price',
  'Sato',
  'Vega',
  'Walsh',
  'Young',
]
const rnd = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)]

function randomClients(n: number): string {
  const last = rnd(LAST)
  return Array.from(
    { length: n },
    (_, i) =>
      `${rnd(FIRST)} ${i === 0 || Math.random() < 0.7 ? last : rnd(LAST)}, ${i > 0 && Math.random() < 0.5 ? 8 + Math.floor(Math.random() * 9) : 20 + Math.floor(Math.random() * 30)}, ${rnd(['Beginner', 'Beginner', 'Intermediate'])}`,
  ).join('\n')
}

function parseClients(text: string): Client[] {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [name = '', age = '', skill = ''] = line.split(',').map((s) => s.trim())
      const [firstName = '', ...rest] = name.split(/\s+/)
      const sk = SKILL_LEVELS.find((s) => s.toLowerCase() === skill.toLowerCase()) ?? null
      return {
        firstName,
        lastName: rest.join(' '),
        age: age ? Number(age) || null : null,
        skillLevel: sk as SkillLevel | null,
      }
    })
}

const clientsToText = (cs: Client[]) =>
  cs.map((c) => `${c.firstName} ${c.lastName}, ${c.age ?? ''}, ${c.skillLevel ?? ''}`).join('\n')

interface Form {
  bookingNumber: string
  date: string
  startTime: string
  type: LessonType | ''
  location: string
  clients: string
  groupSize: string
  notes: string
}

function blankForm(now: number): Form {
  return {
    bookingNumber: String(500000 + Math.floor(Math.random() * 99999)),
    date: dayKey(addDays(now, 4)),
    startTime: '10:00',
    type: 'Group Lesson',
    location: LOCATIONS[0],
    clients: randomClients(3),
    groupSize: '',
    notes: '',
  }
}

function toInput(f: Form, omit: boolean): BookingInput {
  const clients = omit ? [] : parseClients(f.clients)
  return {
    bookingNumber: f.bookingNumber.trim(),
    date: f.date,
    startTime: f.startTime,
    durationMin: 120,
    type: f.type,
    location: omit ? '' : f.location,
    clients,
    groupSize: Number(f.groupSize) || clients.length || (omit ? 3 : 1),
    contact: clients[0]
      ? {
          name: `${clients[0].firstName} ${clients[0].lastName}`,
          phone: '(805) 555-0199',
          email: `${clients[0].firstName.toLowerCase()}@example.com`,
        }
      : { name: '', phone: '', email: '' },
    customerNotes: f.notes,
  }
}

export default function DemoPanel() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<Tab>('time')
  if (!user || user.role !== 'owner') return null
  return (
    <>
      <button className="demo-fab" onClick={() => setOpen(true)} title="Prototype demo controls">
        <FlaskConical size={16} /> Demo
      </button>
      {open && (
        <>
          <div className="drawer-bg" onClick={() => setOpen(false)} />
          <aside className="drawer" aria-label="Demo controls">
            <div className="drawer-head">
              <span className="tag">
                <FlaskConical size={17} />
              </span>
              <div className="flex-1">
                <b>Demo controls</b>
                <span>Simulate FareHarbor events and advance demo time</span>
              </div>
              <button
                className="icon-btn"
                onClick={() => setOpen(false)}
                aria-label="Close demo controls"
              >
                <X size={17} />
              </button>
            </div>
            <div className="drawer-body stack">
              <Tabs
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'time', label: 'Clock' },
                  { value: 'fareharbor', label: 'FareHarbor' },
                  { value: 'outbox', label: 'In-app notifications' },
                  { value: 'settings', label: 'Settings' },
                ]}
              />
              {tab === 'time' && <TimeTab />}
              {tab === 'fareharbor' && <FareHarborTab />}
              {tab === 'outbox' && <OutboxTab onNavigate={() => setOpen(false)} />}
              {tab === 'settings' && <SettingsTab />}
            </div>
          </aside>
        </>
      )}
    </>
  )
}

function TimeTab() {
  const { db, now } = useStore()
  const nextDeadline = useMemo(() => {
    const ds = db.lessons
      .filter((l) => !l.cancelled && l.start > now)
      .flatMap((l) =>
        l.positions
          .filter((p) => p.state === 'assigned' && p.deadline! > now)
          .map((p) => p.deadline!),
      )
      .sort((a, b) => a - b)
    return ds[0]
  }, [db, now])
  const nextAlert = useMemo(() => {
    const w = db.settings.alertWindowHours * HOUR
    const ts = db.lessons
      .filter(
        (l) =>
          !l.cancelled &&
          l.start > now &&
          l.ownerAlertedAt == null &&
          l.positions.some((p) => p.state === 'unassigned' || p.state === 'available'),
      )
      .map((l) => l.start - w)
      .filter((t) => t > now)
      .sort((a, b) => a - b)
    return ts[0]
  }, [db, now])
  return (
    <div className="stack">
      <div className="card">
        <div className="section-title" style={{ marginBottom: 4 }}>
          Simulated current time
        </div>
        <div
          className="num"
          style={{ fontSize: '1.35rem', fontWeight: 700, letterSpacing: '-0.02em' }}
        >
          {fmtDateTime(now)}
        </div>
        <div className="tiny muted">
          {db.demo.clockOffset
            ? `${fmtDuration(db.demo.clockOffset)} ahead of real time`
            : 'Matches real time'}
        </div>
        <div className="row mt">
          <button className="btn sm" onClick={async () => await advanceClock(HOUR)}>
            +1 hour
          </button>
          <button className="btn sm" onClick={async () => await advanceClock(6 * HOUR)}>
            +6 hours
          </button>
          <button className="btn sm" onClick={async () => await advanceClock(DAY)}>
            +1 day
          </button>
          <button className="btn sm" onClick={resetClock} disabled={!db.demo.clockOffset}>
            Back to real time
          </button>
        </div>
        <div className="stack-sm mt">
          <button
            className="btn sm"
            disabled={!nextDeadline}
            onClick={async () => await advanceClock(nextDeadline! - now + 60_000)}
          >
            <FastForward size={14} /> Jump past next acceptance deadline{' '}
            {nextDeadline ? `(${fmtDateTime(nextDeadline)})` : '(none)'}
          </button>
          <button
            className="btn sm"
            disabled={!nextAlert}
            onClick={async () => await advanceClock(nextAlert! - now + 60_000)}
          >
            <FastForward size={14} /> Jump to next owner alert{' '}
            {nextAlert ? `(${fmtDateTime(nextAlert)})` : '(none)'}
          </button>
        </div>
        <p className="tiny muted mt">
          Moving the clock runs the scheduled check (UC-3): assigned lessons not accepted 24 hours
          before the start are released to the Available list, and lessons with no instructor inside
          the owner's alert window ({db.settings.alertWindowHours}h) create an in-app alert.
        </p>
      </div>
      <div className="card stack-sm">
        <label className="check">
          <input
            type="checkbox"
            checked={db.demo.schedulerPaused}
            onChange={async (e) => await setDemoFlag('schedulerPaused', e.target.checked)}
          />
          Pause the scheduled check (simulate it not running on time – UC-3 E4)
        </label>
        <div className="tiny muted">
          Last run: {fmtDateTime(db.demo.lastSchedulerRun)}. When un-paused, every overdue lesson is
          processed in order of start time.
        </div>
      </div>
    </div>
  )
}

function FareHarborTab() {
  const { db, now } = useStore()
  const toast = useResultToast()
  const [mode, setMode] = useState<'new' | 'change'>('new')
  const [form, setForm] = useState<Form>(() => blankForm(now))
  const [omit, setOmit] = useState(false)
  const [sel, setSel] = useState('')
  const set = (k: keyof Form, v: string) => setForm((f) => ({ ...f, [k]: v }))

  const upcoming = db.lessons
    .filter((l) => !l.cancelled && l.start > now)
    .sort((a, b) => a.start - b.start)

  const loadLesson = (id: string) => {
    setSel(id)
    const [lessonId, bookingNumber] = id.split('|')
    const l = db.lessons.find((x) => x.id === lessonId)
    if (!l) return
    const booking = l.components?.find((b) => b.bookingNumber === bookingNumber)
    setForm({
      bookingNumber: booking?.bookingNumber || l.bookingNumber,
      date: booking?.date || dayKey(l.start),
      startTime: booking?.startTime || toHM(l.start),
      type: booking?.type || l.type,
      location: booking?.location ?? l.location,
      clients: clientsToText(booking?.clients || l.clients),
      groupSize: String(booking?.groupSize ?? l.groupSize),
      notes: booking?.customerNotes ?? l.customerNotes,
    })
  }

  const late = () => {
    const t = now + 6 * HOUR
    const h = Math.min(16, Math.max(8, new Date(t).getHours()))
    const d = new Date(t).getHours() > 16 ? addDays(startOfDay(t), 1) : startOfDay(t)
    setForm({
      ...blankForm(now),
      date: dayKey(d),
      startTime: `${String(h).padStart(2, '0')}:00`,
      clients: randomClients(2),
      type: 'Private (2-person)',
    })
  }

  return (
    <div className="stack">
      <Alert kind="info">
        These forms play the part of FareHarbor sending a booking to the system (UC-5 / UC-6).
        Production would receive events from the FareHarbor API. This grading demo uses synthetic
        API events and has no access to real bookings.
      </Alert>
      <label className="check">
        <input
          type="checkbox"
          checked={db.demo.fareHarborApiDown}
          onChange={async (e) => await setDemoFlag('fareHarborApiDown', e.target.checked)}
        />
        Simulated FareHarbor API unavailable (events are held until restored; no email fallback)
      </label>
      <Tabs
        value={mode}
        onChange={(m) => {
          setMode(m)
          if (m === 'new') setForm(blankForm(now))
          else if (upcoming[0]) loadLesson(upcoming[0].id)
        }}
        options={[
          { value: 'new', label: 'New booking' },
          { value: 'change', label: 'Change / cancel booking' },
        ]}
      />
      {mode === 'new' && (
        <div className="row">
          <button className="btn sm" onClick={() => setForm(blankForm(now))}>
            <Dices size={14} /> Random booking
          </button>
          <button className="btn sm" onClick={late}>
            <CalendarClock size={14} /> Late booking (under 24h)
          </button>
          <button
            className="btn sm"
            onClick={() =>
              setForm({ ...blankForm(now), clients: randomClients(8), type: 'Private Group' })
            }
          >
            <Users size={14} /> Group of 8
          </button>
        </div>
      )}
      {mode === 'change' && (
        <label className="field">
          Booking to change
          <select value={sel} onChange={(e) => loadLesson(e.target.value)}>
            {upcoming.flatMap((l: Lesson) =>
              l.components?.length
                ? l.components.map((b) => (
                    <option key={l.id + '|' + b.bookingNumber} value={l.id + '|' + b.bookingNumber}>
                      #{b.bookingNumber} · {fmtDateTime(l.start)} · {b.groupSize} students ·{' '}
                      {lessonStatus(l, now)}
                    </option>
                  ))
                : [
                    <option key={l.id} value={l.id}>
                      #{l.bookingNumber} · {fmtDateTime(l.start)} · {l.type} · {l.groupSize} ·{' '}
                      {lessonStatus(l, now)}
                    </option>,
                  ],
            )}
          </select>
        </label>
      )}
      <div className="grid grid-2">
        <label className="field">
          Booking number
          <input
            type="text"
            value={form.bookingNumber}
            disabled={mode === 'change'}
            onChange={(e) => set('bookingNumber', e.target.value)}
          />
        </label>
        <label className="field">
          Lesson type
          <select value={form.type} onChange={(e) => set('type', e.target.value)}>
            {LESSON_TYPES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label className="field">
          Date
          <input type="date" value={form.date} onChange={(e) => set('date', e.target.value)} />
        </label>
        <label className="field">
          Start time (2-hour lesson)
          <input
            type="time"
            step={1800}
            value={form.startTime}
            onChange={(e) => set('startTime', e.target.value)}
          />
        </label>
      </div>
      <label className="field">
        Meeting location
        <select value={form.location} onChange={(e) => set('location', e.target.value)}>
          {LOCATIONS.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </label>
      <label className="field">
        Clients – one per line: First Last, age, skill
        <textarea value={form.clients} onChange={(e) => set('clients', e.target.value)} rows={4} />
        <span className="hint">
          Group size = {Number(form.groupSize) || parseClients(form.clients).length} · tip: reuse a
          past client's name (e.g. “Ava Martinez”) to see repeat-client matching.
        </span>
      </label>
      <label className="field">
        Customer notes
        <input type="text" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
      </label>
      {mode === 'new' ? (
        <>
          <label className="check small">
            <input type="checkbox" checked={omit} onChange={(e) => setOmit(e.target.checked)} />
            Leave out details (simulate a booking that cannot be read – UC-5 E2)
          </label>
          <button
            className="btn primary"
            onClick={async () => {
              if (toast(await importBooking(toInput(form, omit)))) setForm(blankForm(now))
            }}
          >
            Send booking from FareHarbor
          </button>
        </>
      ) : (
        <div className="row">
          <button
            className="btn primary"
            disabled={!sel}
            onClick={async () =>
              toast(
                await changeBooking({
                  ...toInput(form, false),
                  groupSize: parseClients(form.clients).length || Number(form.groupSize),
                }),
              )
            }
          >
            Send change
          </button>
          <button
            className="btn danger"
            disabled={!sel}
            onClick={async () => toast(await cancelBookingFromFareHarbor(form.bookingNumber))}
          >
            Client cancelled in FareHarbor
          </button>
        </div>
      )}
    </div>
  )
}

function OutboxTab({ onNavigate }: { onNavigate: () => void }) {
  const { db } = useStore()
  const nav = useNavigate()
  const [who, setWho] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const list = db.emails.filter((e) => !who || e.to === who)
  return (
    <div className="stack">
      <div className="row">
        <select value={who} onChange={(e) => setWho(e.target.value)} style={{ flex: 1 }}>
          <option value="">Everyone ({db.emails.length})</option>
          {db.users.map((u) => (
            <option key={u.id} value={u.email}>
              {u.name} ({db.emails.filter((e) => e.to === u.email).length})
            </option>
          ))}
        </select>
        <button className="btn sm" onClick={clearOutbox} disabled={!db.emails.length}>
          <Trash2 size={14} /> Clear
        </button>
      </div>
      <p className="tiny muted">
        Every in-app notification the system sends lands here instead of a real inbox. Click one to
        read it.
      </p>
      {list.length === 0 && (
        <div className="empty">
          <div className="ring">
            <Inbox size={20} />
          </div>
          No notifications yet.
        </div>
      )}
      {list.slice(0, 120).map((e) => (
        <div
          key={e.id}
          className={`email ${e.delivered ? '' : 'failed'} ${openId === e.id ? 'open' : ''}`}
          onClick={() => setOpenId(openId === e.id ? null : e.id)}
        >
          <div className="top">
            <span>
              To <b style={{ color: 'var(--text-2)' }}>{e.toName}</b> · {fmtDateTime(e.at)}
            </span>
            {!e.delivered && <span className="badge b-red right">Not delivered</span>}
          </div>
          <div className="subj">{e.subject}</div>
          <div className="body">{e.body}</div>
          {e.link && openId === e.id && (
            <button
              className="btn sm primary mt"
              onClick={(ev) => {
                ev.stopPropagation()
                onNavigate()
                nav(e.link!.path)
              }}
            >
              {e.link.label} <ArrowRight size={14} />
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

function SettingsTab() {
  const { db } = useStore()
  const [confirm, setConfirm] = useState(false)
  return (
    <div className="stack">
      <div className="card stack-sm">
        <h3>Owner alert window</h3>
        <p className="small muted">
          Alert the owner when a lesson with no instructor starts within this many hours.
        </p>
        <select
          value={db.settings.alertWindowHours}
          onChange={async (e) => await setAlertWindow(Number(e.target.value))}
        >
          {[6, 12, 24, 36, 48].map((h) => (
            <option key={h} value={h}>
              {h} hours
            </option>
          ))}
        </select>
      </div>
      <div className="card stack-sm">
        <h3>Email delivery failures</h3>
        <p className="small muted">
          Simulate a failed in-app notification for an instructor (GroupMe delivery is tracked
          separately).
        </p>
        {db.users.map((u) => (
          <label key={u.id} className="check small">
            <input
              type="checkbox"
              checked={u.emailBounces}
              onChange={async (e) => await setBounce(u.id, e.target.checked)}
            />
            {u.name} <span className="muted">({u.email})</span>
          </label>
        ))}
      </div>
      <div className="card stack-sm">
        <h3>Reset demo data</h3>
        <p className="small muted">
          Replaces the shared schedule and deletes saved agent runs and preferences. All testers are
          affected. Real message delivery records are retained.
        </p>
        {confirm ? (
          <div className="row">
            <button
              className="btn danger"
              onClick={async () => {
                await freshSeed()
                setConfirm(false)
              }}
            >
              Yes, reset everything
            </button>
            <button className="btn" onClick={() => setConfirm(false)}>
              Keep my data
            </button>
          </div>
        ) : (
          <button className="btn danger" onClick={() => setConfirm(true)}>
            Reset demo data…
          </button>
        )}
      </div>
    </div>
  )
}
