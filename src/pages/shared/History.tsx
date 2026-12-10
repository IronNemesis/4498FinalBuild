// UC-13 View Lesson History (and entry point for UC-14 Edit Lesson History)
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { NotebookPen, SearchX } from 'lucide-react'
import { useMe } from '../../auth'
import { useStore } from '../../domain/store'
import { clientNames, holds, instructorIds, lessonStatus, userById } from '../../domain/rules'
import { addDays, dayKey, fmtDate, fmtTime, fromDayKey } from '../../domain/time'
import { Alert, Empty, StatusBadge } from '../../components/ui'
import type { Lesson } from '../../domain/types'

export default function History() {
  const me = useMe()
  const { db, now } = useStore()
  const nav = useNavigate()
  const isOwner = me.role === 'owner'
  const [from, setFrom] = useState(dayKey(addDays(now, -30)))
  const [to, setTo] = useState(dayKey(now))
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [sort, setSort] = useState<'date' | 'instructor' | 'type'>('date')

  const searching = isOwner && (first.trim() || last.trim())
  const nameOf = (l: Lesson) =>
    instructorIds(l)
      .map((id) => userById(db, id)?.name ?? '')
      .join(', ')
  let list = db.lessons.filter((l) => l.start < now).filter((l) => isOwner || holds(l, me.id))
  if (searching) {
    const f = first.trim().toLowerCase()
    const la = last.trim().toLowerCase()
    list = list.filter((l) =>
      l.clients.some(
        (c) => (!f || c.firstName.toLowerCase() === f) && (!la || c.lastName.toLowerCase() === la),
      ),
    )
  } else {
    list = list.filter((l) => l.start >= fromDayKey(from) && l.start < addDays(fromDayKey(to), 1))
  }
  list.sort((a, b) =>
    sort === 'instructor'
      ? nameOf(a).localeCompare(nameOf(b)) || b.start - a.start
      : sort === 'type'
        ? a.type.localeCompare(b.type) || b.start - a.start
        : b.start - a.start,
  )

  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Lesson history</h1>
          <p>
            {isOwner
              ? 'All past lessons. Open one to see notes or correct the record.'
              : 'Lessons you have taught.'}
          </p>
        </div>
      </div>
      <div className="card row end">
        <label className="field">
          From
          <input
            type="date"
            value={from}
            onChange={(e) => e.target.value && setFrom(e.target.value)}
            disabled={!!searching}
          />
        </label>
        <label className="field">
          To
          <input
            type="date"
            value={to}
            onChange={(e) => e.target.value && setTo(e.target.value)}
            disabled={!!searching}
          />
        </label>
        {isOwner && (
          <>
            <label className="field">
              Client first name
              <input
                type="text"
                value={first}
                onChange={(e) => setFirst(e.target.value)}
                placeholder="Ava"
              />
            </label>
            <label className="field">
              Client last name
              <input
                type="text"
                value={last}
                onChange={(e) => setLast(e.target.value)}
                placeholder="Martinez"
              />
            </label>
          </>
        )}
        <label className="field">
          Sort by
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="date">Date (newest first)</option>
            <option value="instructor">Instructor</option>
            <option value="type">Lesson type</option>
          </select>
        </label>
      </div>
      {searching && (
        <Alert kind="info">
          Showing every past lesson with a client named “{`${first} ${last}`.trim()}”. Matches use
          first and last name only, so check it's the same person.
        </Alert>
      )}
      <div className="card flush scroll-x">
        {list.length === 0 ? (
          <Empty icon={SearchX}>No lessons match.</Empty>
        ) : (
          <table className="tbl">
            <thead>
              <tr>
                <th>Date</th>
                <th>Lesson</th>
                <th>Group</th>
                <th>Instructors</th>
                {isOwner && <th>Clients</th>}
                <th>Notes</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {list.map((l) => (
                <tr
                  key={l.id}
                  className="click"
                  onClick={() => nav(`/lesson/${l.id}`)}
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && nav(`/lesson/${l.id}`)}
                >
                  <td className="nowrap bold">
                    {fmtDate(l.start)}
                    <div className="tiny muted">{fmtTime(l.start)}</div>
                  </td>
                  <td className="nowrap">{l.type}</td>
                  <td>
                    {l.groupSize}
                    {l.actualStudents != null && l.actualStudents !== l.groupSize && (
                      <span className="tiny muted"> (actual {l.actualStudents})</span>
                    )}
                  </td>
                  <td>{nameOf(l) || <span className="badge b-red">None</span>}</td>
                  {isOwner && <td className="small">{clientNames(l)}</td>}
                  <td>
                    {l.notes.length ? (
                      <span className="ico-text muted">
                        <NotebookPen size={14} /> {l.notes.length}
                      </span>
                    ) : (
                      <span className="faint">—</span>
                    )}
                  </td>
                  <td>
                    <StatusBadge status={lessonStatus(l, now)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
