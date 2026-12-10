// UC-12 Log Lesson Notes
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { MousePointerClick, NotebookPen } from 'lucide-react'
import { useMe } from '../../auth'
import { useStore } from '../../domain/store'
import { holds } from '../../domain/rules'
import { saveNote } from '../../domain/ops'
import { fmtDate, fmtDateTime } from '../../domain/time'
import { Alert, Empty, LessonRow, useResultToast, revealDetail } from '../../components/ui'
import type { Lesson, Result } from '../../domain/types'

export default function Notes() {
  const me = useMe()
  const { db, now } = useStore()
  const [params, setParams] = useSearchParams()
  const sel = params.get('lesson')
  const lessons = db.lessons
    .filter((l) => !l.cancelled && l.start <= now && holds(l, me.id))
    .sort((a, b) => b.start - a.start)
  const selected = lessons.find((l) => l.id === sel)
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Lesson notes</h1>
          <p>
            Record skill progress, issues, or safety concerns and the actual number of students for
            lessons you've taught.
          </p>
        </div>
      </div>
      <div className="split">
        <div className="card">
          <div className="card-head">
            <h2>
              <NotebookPen size={17} /> Lessons you've taught
            </h2>
            <span className="count">{lessons.length}</span>
          </div>
          {lessons.length === 0 ? (
            <Empty>No lessons have started yet.</Empty>
          ) : (
            <div className="lesson-list">
              {lessons.map((l) => {
                const mine = l.notes.some((n) => n.authorId === me.id)
                return (
                  <LessonRow
                    key={l.id}
                    lesson={l}
                    selected={l.id === sel}
                    onClick={() => (setParams({ lesson: l.id }), revealDetail())}
                    extra={
                      mine ? (
                        <span className="badge b-Accepted">Notes logged</span>
                      ) : (
                        <span className="badge b-Unassigned">No notes yet</span>
                      )
                    }
                  />
                )
              })}
            </div>
          )}
        </div>
        <div id="detail">
          {selected ? (
            <NoteForm key={selected.id} lesson={selected} />
          ) : (
            <div className="card">
              <Empty icon={MousePointerClick}>Pick a lesson to add notes.</Empty>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function NoteForm({ lesson }: { lesson: Lesson }) {
  const me = useMe()
  const toast = useResultToast()
  const mine = [...lesson.notes].reverse().find((n) => n.authorId === me.id)
  const [text, setText] = useState(mine?.text ?? '')
  const [actual, setActual] = useState(
    mine?.actualStudents != null ? String(mine.actualStudents) : '',
  )
  const [r, setR] = useState<Result | null>(null)
  const others = lesson.notes.filter((n) => n !== mine)
  const save = async () => {
    const res = await saveNote(lesson.id, me.id, text, actual, mine?.id)
    setR(res)
    if (res.ok) toast(res)
  }
  return (
    <div className="card stack">
      <div>
        <h2>
          {lesson.type} · {fmtDate(lesson.start)}
        </h2>
        <div className="sub small muted">
          Booked for {lesson.groupSize} · {lesson.clients.map((c) => c.firstName).join(', ')}
        </div>
      </div>
      {mine && (
        <Alert kind="info">
          You logged notes {fmtDateTime(mine.editedAt ?? mine.at)}. Editing will update them.
        </Alert>
      )}
      <label className="field">
        Notes (skill progress, issues, safety concerns)
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="e.g. Both kids stood up by the end. Watch the rip near the south jetty."
        />
      </label>
      <label className="field" style={{ maxWidth: 220 }}>
        Actual number of students
        <input
          type="number"
          min={0}
          step={1}
          value={actual}
          onChange={(e) => setActual(e.target.value)}
        />
      </label>
      {r && !r.ok && <Alert kind="error">{r.error}</Alert>}
      <div>
        <button className="btn primary" onClick={save}>
          {mine ? 'Update notes' : 'Save notes'}
        </button>
      </div>
      {others.length > 0 && (
        <div className="stack-sm">
          <div className="section-title">Other notes on this lesson</div>
          {others.map((n) => (
            <div key={n.id} className="note">
              {n.text}
              <div className="by">{fmtDateTime(n.at)}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
