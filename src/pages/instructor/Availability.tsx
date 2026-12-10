// UC-11 Edit Availability and Preferences
import { useEffect, useState } from 'react'
import { useBlocker, useNavigate } from 'react-router-dom'
import { Copy, Plus, Save, SlidersHorizontal, Clock, Undo2, X } from 'lucide-react'
import { useMe } from '../../auth'
import { useStore } from '../../domain/store'
import { saveAvailability, validateAvailability } from '../../domain/ops'
import {
  AGE_GROUPS,
  SKILL_LEVELS,
  type Preferences,
  type WeeklyAvailability,
} from '../../domain/types'
import { DAY_NAMES, DAY_SHORT, hmToMin } from '../../domain/time'
import { Alert, LessonRow, Modal, useResultToast } from '../../components/ui'

// Show Monday first.
const ORDER = [1, 2, 3, 4, 5, 6, 0]

/** Order-independent form of the editable values, to tell whether anything has changed since the last save. */
const fingerprint = (av: WeeklyAvailability, p: Preferences, max: string) =>
  JSON.stringify([
    av.map((rs) => [...rs].sort((a, b) => a.start.localeCompare(b.start))),
    [...p.ageGroups].sort(),
    [...p.skillLevels].sort(),
    max.trim(),
  ])

export default function Availability() {
  const me = useMe()
  const nav = useNavigate()
  const { db } = useStore()
  const toast = useResultToast()
  const [av, setAv] = useState<WeeklyAvailability>(() => structuredClone(me.availability))
  const [prefs, setPrefs] = useState<Preferences>(() => structuredClone(me.preferences))
  const [maxText, setMaxText] = useState(String(me.preferences.maxLessonsPerDay))
  const [errors, setErrors] = useState<string[]>([])
  const [outside, setOutside] = useState<string[]>([])
  const [copyFrom, setCopyFrom] = useState<number | null>(null)
  const [copyTo, setCopyTo] = useState<number[]>([])

  const setRange = (d: number, i: number, k: 'start' | 'end', v: string) =>
    setAv((a) =>
      a.map((rs, di) => (di === d ? rs.map((r, ri) => (ri === i ? { ...r, [k]: v } : r)) : rs)),
    )
  const addRange = (d: number) =>
    setAv((a) =>
      a.map((rs, di) =>
        di === d
          ? [...rs, { start: rs.length ? rs[rs.length - 1].end : '08:00', end: '17:00' }]
          : rs,
      ),
    )
  const removeRange = (d: number, i: number) =>
    setAv((a) => a.map((rs, di) => (di === d ? rs.filter((_, ri) => ri !== i) : rs)))
  const toggle = <T,>(list: T[], v: T) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v]

  const doCopy = () => {
    if (copyFrom == null) return
    setAv((a) => a.map((rs, di) => (copyTo.includes(di) ? structuredClone(a[copyFrom]) : rs)))
    setCopyFrom(null)
    setCopyTo([])
  }

  const dirty =
    fingerprint(av, prefs, maxText) !==
    fingerprint(me.availability, me.preferences, String(me.preferences.maxLessonsPerDay))

  // Changes in midstream: don't silently throw away edits when the user leaves the page.
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!dirty) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const save = async (): Promise<boolean> => {
    const p = { ...prefs, maxLessonsPerDay: Number(maxText) }
    const errs = await validateAvailability(av, p)
    setErrors(errs)
    if (errs.length) return false
    const r = await saveAvailability(me.id, av, p)
    if (r.ok) {
      toast(r)
      setOutside(r.value)
      return true
    }
    setErrors(r.details ?? [r.error])
    return false
  }
  const discard = () => {
    setAv(structuredClone(me.availability))
    setPrefs(structuredClone(me.preferences))
    setMaxText(String(me.preferences.maxLessonsPerDay))
    setErrors([])
  }

  const outsideLessons = outside.map((id) => db.lessons.find((l) => l.id === id)!).filter(Boolean)

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Availability & preferences</h1>
          <p>
            The hours you can teach each week. The owner's suggestions and your Available lessons
            use these.
          </p>
        </div>
        <div className="page-actions">
          {dirty && (
            <>
              <span className="badge b-Unassigned">
                <span className="dot" />
                Unsaved changes
              </span>
              <button className="btn ghost" onClick={discard}>
                <Undo2 size={16} /> Discard
              </button>
            </>
          )}
          <button className="btn primary" onClick={save} disabled={!dirty && me.hasSetAvailability}>
            <Save size={16} /> Save changes
          </button>
        </div>
      </div>
      {blocker.state === 'blocked' && (
        <Modal title="Save your changes?" onClose={() => blocker.reset()}>
          <div className="stack">
            <p className="muted">
              You changed your availability or preferences but haven't saved. If you leave now, the
              changes are lost.
            </p>
            <div className="row">
              <button
                className="btn primary"
                onClick={async () => {
                  if (await save()) blocker.proceed()
                  else blocker.reset()
                }}
              >
                <Save size={16} /> Save and leave
              </button>
              <button className="btn danger" onClick={() => blocker.proceed()}>
                Discard changes
              </button>
              <button className="btn ghost right" onClick={() => blocker.reset()}>
                Keep editing
              </button>
            </div>
          </div>
        </Modal>
      )}
      {!me.hasSetAvailability && (
        <Alert kind="info">
          Welcome! Enter the hours you can teach each week, then save. You can change them any time.
        </Alert>
      )}
      {errors.length > 0 && (
        <Alert kind="error">
          Fix these entries before saving:
          <ul>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}
      {outsideLessons.length > 0 && (
        <div className="card stack-sm">
          <Alert kind="warn">
            These lessons fall outside your new availability. They stay assigned to you until the
            owner changes them – let Justin know.
          </Alert>
          <div className="lesson-list">
            {outsideLessons.map((l) => (
              <LessonRow key={l.id} lesson={l} me={me.id} onClick={() => nav(`/lesson/${l.id}`)} />
            ))}
          </div>
        </div>
      )}
      <div className="grid grid-2-1">
        <div className="card">
          <div className="card-head" style={{ marginBottom: 4 }}>
            <h2>
              <Clock size={17} /> Weekly hours
            </h2>
          </div>
          {ORDER.map((d) => (
            <div key={d} className="avail-row">
              <div>
                <div className="day">{DAY_NAMES[d]}</div>
                <button
                  className="btn ghost sm"
                  style={{ paddingLeft: 0, marginTop: 4 }}
                  onClick={() => (setCopyFrom(d), setCopyTo([]))}
                  disabled={!av[d].length}
                >
                  <Copy size={13} /> Copy to…
                </button>
              </div>
              <div>
                {av[d].length === 0 && (
                  <div className="small faint" style={{ margin: '7px 0 10px' }}>
                    Not available
                  </div>
                )}
                {av[d].map((r, i) => (
                  <div key={i} className="range">
                    <input
                      type="time"
                      step={900}
                      value={r.start}
                      onChange={(e) => setRange(d, i, 'start', e.target.value)}
                      aria-label={`${DAY_NAMES[d]} start`}
                    />
                    <span className="muted small">to</span>
                    <input
                      type="time"
                      step={900}
                      value={r.end}
                      onChange={(e) => setRange(d, i, 'end', e.target.value)}
                      aria-label={`${DAY_NAMES[d]} end`}
                    />
                    <button
                      className="icon-btn"
                      onClick={() => removeRange(d, i)}
                      aria-label={`Remove ${DAY_NAMES[d]} hours`}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
                <button className="btn sm" onClick={() => addRange(d)}>
                  <Plus size={14} /> Add hours
                </button>
                {copyFrom === d && (
                  <div className="note mt stack-sm">
                    <div className="small bold">Copy {DAY_NAMES[d]}’s hours to:</div>
                    <div className="chips">
                      {ORDER.filter((x) => x !== d).map((x) => (
                        <button
                          key={x}
                          className={`chip-toggle ${copyTo.includes(x) ? 'on' : ''}`}
                          onClick={() => setCopyTo(toggle(copyTo, x))}
                        >
                          {DAY_SHORT[x]}
                        </button>
                      ))}
                    </div>
                    <div className="row">
                      <button className="btn sm primary" disabled={!copyTo.length} onClick={doCopy}>
                        Copy
                      </button>
                      <button className="btn sm" onClick={() => setCopyFrom(null)}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <div>
                <h2>Week at a glance</h2>
                <div className="sub">6 am – 8 pm · updates as you edit</div>
              </div>
            </div>
            <WeekViz av={av} />
          </div>
          <div className="card stack">
            <div>
              <h2 className="ico-text">
                <SlidersHorizontal size={17} className="muted" /> Preferences
              </h2>
              <p className="small muted" style={{ marginTop: 4 }}>
                Used for suggestions only – you may still be assigned lessons outside them.
              </p>
            </div>
            <div className="stack-sm">
              <div className="section-title" style={{ marginBottom: 0 }}>
                Age groups
              </div>
              <div className="chips">
                {AGE_GROUPS.map((g) => (
                  <button
                    key={g}
                    className={`chip-toggle ${prefs.ageGroups.includes(g) ? 'on' : ''}`}
                    onClick={() => setPrefs({ ...prefs, ageGroups: toggle(prefs.ageGroups, g) })}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>
            <div className="stack-sm">
              <div className="section-title" style={{ marginBottom: 0 }}>
                Skill levels
              </div>
              <div className="chips">
                {SKILL_LEVELS.map((s) => (
                  <button
                    key={s}
                    className={`chip-toggle ${prefs.skillLevels.includes(s) ? 'on' : ''}`}
                    onClick={() =>
                      setPrefs({ ...prefs, skillLevels: toggle(prefs.skillLevels, s) })
                    }
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <label className="field" style={{ maxWidth: 200 }}>
              Most lessons per day
              <input
                type="number"
                min={1}
                step={1}
                value={maxText}
                onChange={(e) => setMaxText(e.target.value)}
              />
            </label>
            <button
              className="btn primary"
              onClick={save}
              disabled={!dirty && me.hasSetAvailability}
            >
              <Save size={16} /> Save availability & preferences
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const VIZ_FROM = 6 * 60
const VIZ_TO = 20 * 60

function WeekViz({ av }: { av: WeeklyAvailability }) {
  const pct = (m: number) =>
    ((Math.min(Math.max(m, VIZ_FROM), VIZ_TO) - VIZ_FROM) / (VIZ_TO - VIZ_FROM)) * 100
  return (
    <div className="week-viz">
      <div />
      {ORDER.map((d) => (
        <div key={d} className="lbl">
          {DAY_SHORT[d]}
        </div>
      ))}
      <div className="hrs">
        {[6, 9, 12, 15, 18].map((h) => (
          <span key={h} style={{ top: `${pct(h * 60)}%` }}>
            {h > 12 ? h - 12 : h}
            {h >= 12 ? 'p' : 'a'}
          </span>
        ))}
      </div>
      {ORDER.map((d) => (
        <div key={d} className="col">
          {av[d].map((r, i) => {
            const a = hmToMin(r.start)
            const b = hmToMin(r.end)
            if (!(b > a) || Number.isNaN(a) || Number.isNaN(b)) return null
            return (
              <i
                key={i}
                style={{ top: `${pct(a)}%`, height: `${Math.max(pct(b) - pct(a), 0)}%` }}
                title={`${r.start}–${r.end}`}
              />
            )
          })}
        </div>
      ))}
    </div>
  )
}
