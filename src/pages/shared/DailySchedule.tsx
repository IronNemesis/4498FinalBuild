// UC-9 View Daily Schedule
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { CalendarX, ChevronLeft, ChevronRight, ListOrdered, Users } from 'lucide-react'
import { useMe } from '../../auth'
import { initials } from '../../components/initials'
import { useStore } from '../../domain/store'
import { holds, instructorIds, lessonStatus, userById } from '../../domain/rules'
import { addDays, dayKey, fmtDateLong, fmtRange, fromDayKey } from '../../domain/time'
import { Empty, LessonRow } from '../../components/ui'

export default function DailySchedule() {
  const me = useMe()
  const { db, now } = useStore()
  const nav = useNavigate()
  const { date = dayKey(now) } = useParams()
  const [onlyMine, setOnlyMine] = useState(me.role === 'instructor')
  const day = fromDayKey(date)

  const all = db.lessons.filter((l) => dayKey(l.start) === date).sort((a, b) => a.start - b.start)
  const lessons = onlyMine ? all.filter((l) => holds(l, me.id)) : all
  const active = all.filter((l) => !l.cancelled)
  const staff = [...new Set(active.flatMap(instructorIds))]
    .map((id) => userById(db, id)!)
    .sort((a, b) => a.name.localeCompare(b.name))
  const go = (n: number) => nav(`/day/${dayKey(addDays(day, n))}`)

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <div className="eyebrow">{date === dayKey(now) ? 'Today' : 'Daily schedule'}</div>
          <h1>{fmtDateLong(day)}</h1>
          <p>
            {active.length} group{active.length === 1 ? '' : 's'} · {staff.length} instructor
            {staff.length === 1 ? '' : 's'} working
          </p>
        </div>
        <div className="page-actions">
          <button className="icon-btn" onClick={() => go(-1)} aria-label="Previous day">
            <ChevronLeft size={17} />
          </button>
          <input
            type="date"
            value={date}
            onChange={(e) => e.target.value && nav(`/day/${e.target.value}`)}
            className="w-auto"
          />
          <button className="icon-btn" onClick={() => go(1)} aria-label="Next day">
            <ChevronRight size={17} />
          </button>
          {date !== dayKey(now) && (
            <button className="btn sm" onClick={() => nav(`/day/${dayKey(now)}`)}>
              Today
            </button>
          )}
        </div>
      </div>
      <div className="grid grid-2-1">
        <div className="card">
          <div className="card-head">
            <h2>
              <ListOrdered size={17} /> Lessons
            </h2>
            {me.role === 'instructor' && (
              <label className="check small">
                <input
                  type="checkbox"
                  checked={onlyMine}
                  onChange={(e) => setOnlyMine(e.target.checked)}
                />{' '}
                Only my lessons
              </label>
            )}
          </div>
          {lessons.length === 0 ? (
            <Empty icon={CalendarX}>
              {onlyMine ? 'You have no lessons this day.' : 'No lessons this day.'}
            </Empty>
          ) : (
            <div className="lesson-list">
              {lessons.map((l) => {
                const status = lessonStatus(l, now)
                const priv = l.type !== 'Group Lesson' && l.type !== 'Kayak Tour'
                return (
                  <LessonRow
                    key={l.id}
                    lesson={l}
                    me={me.id}
                    onClick={() => nav(`/lesson/${l.id}`)}
                    extra={
                      <div className="row tight">
                        <span className={`badge ${priv ? 'b-blue' : 'b-gray'}`}>
                          {priv ? 'Private' : l.type === 'Kayak Tour' ? 'Tour' : 'Public group'}
                        </span>
                        {l.positions.length > 1 && status !== 'Cancelled' && (
                          <span className="badge b-Needs">
                            Needs {l.positions.length} instructors
                          </span>
                        )}
                      </div>
                    }
                  />
                )
              })}
            </div>
          )}
        </div>
        <div className="card">
          <div className="card-head">
            <h2>
              <Users size={17} /> Who's working
            </h2>
            <span className="count">{staff.length}</span>
          </div>
          {staff.length === 0 ? (
            <Empty icon={Users}>No instructors scheduled.</Empty>
          ) : (
            <div className="stack-sm">
              {staff.map((u) => {
                const theirs = active.filter((l) => holds(l, u.id))
                return (
                  <div key={u.id} className="note">
                    <div className="row">
                      <span
                        className="avatar"
                        style={{ width: 30, height: 30, fontSize: '0.7rem' }}
                      >
                        {initials(u.name)}
                      </span>
                      <b>{u.name}</b>
                      {u.id === me.id && <span className="badge b-mine">You</span>}
                      <span className="small muted right">
                        {theirs.length} lesson{theirs.length > 1 ? 's' : ''}
                      </span>
                    </div>
                    <div className="stack-sm" style={{ gap: 2, marginTop: 8 }}>
                      {theirs.map((l) => (
                        <div key={l.id} className="small">
                          <span className="num bold">{fmtRange(l.start, l.end)}</span>{' '}
                          <span className="muted">
                            · {l.type} ({l.groupSize}) · {l.location.split(' – ')[0]}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
