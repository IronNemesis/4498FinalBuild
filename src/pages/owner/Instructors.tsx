// UC-17 Edit Instructor Accounts · UC-20 Create Instructor Account
import { useState } from 'react'
import { KeyRound, Mail, Save, UserPlus } from 'lucide-react'
import { useStore } from '../../domain/store'
import { initials } from '../../components/initials'
import { holds, instructors, suggestInstructors } from '../../domain/rules'
import {
  createInstructor,
  reactivateInstructor,
  removeFromLesson,
  resendInvite,
  sendPasswordReset,
  updateInstructor,
} from '../../domain/ops'
import { DAY_SHORT } from '../../domain/time'
import { Alert, LessonRow, Modal, useResultToast } from '../../components/ui'
import type { Result, User } from '../../domain/types'

export default function Instructors() {
  const { db, now } = useStore()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const list = instructors(db).sort(
    (a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name),
  )
  const editUser = list.find((u) => u.id === editing)
  return (
    <div className="stack">
      <div className="page-head">
        <div>
          <h1>Instructors</h1>
          <p>{list.filter((u) => u.active).length} active instructors</p>
        </div>
        <button className="btn primary" onClick={() => setAdding(true)}>
          <UserPlus size={16} /> Add instructor
        </button>
      </div>
      <div className="card flush scroll-x">
        <table className="tbl">
          <thead>
            <tr>
              <th>Name</th>
              <th>Contact</th>
              <th>Available</th>
              <th style={{ textAlign: 'right' }}>Upcoming</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {list.map((u) => (
              <tr
                key={u.id}
                className="click"
                onClick={() => setEditing(u.id)}
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setEditing(u.id)}
              >
                <td>
                  <div className="person" style={{ opacity: u.active ? 1 : 0.55 }}>
                    <span className="avatar">{initials(u.name)}</span>
                    {u.name}
                  </div>
                </td>
                <td>
                  <div>{u.email}</div>
                  <div className="tiny muted nowrap">{u.phone}</div>
                </td>
                <td>
                  {u.hasSetAvailability ? (
                    <div className="row tight" style={{ flexWrap: 'nowrap' }}>
                      {[1, 2, 3, 4, 5, 6, 0].map((i) => (
                        <span
                          key={i}
                          className={`badge ${u.availability[i].length ? 'b-blue' : 'b-gray'}`}
                          style={{ padding: '0 5px', opacity: u.availability[i].length ? 1 : 0.5 }}
                          title={
                            u.availability[i].map((r) => `${r.start}–${r.end}`).join(', ') ||
                            'Not available'
                          }
                        >
                          {DAY_SHORT[i].slice(0, 2)}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="small muted">Not entered yet</span>
                  )}
                </td>
                <td className="num bold" style={{ textAlign: 'right' }}>
                  {db.lessons.filter((l) => !l.cancelled && l.start > now && holds(l, u.id)).length}
                </td>
                <td>
                  {!u.active ? (
                    <span className="badge b-gray">Inactive</span>
                  ) : u.password == null ? (
                    <span className="badge b-Unassigned">Invited</span>
                  ) : (
                    <span className="badge b-Accepted">Active</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {adding && (
        <AddInstructor
          onClose={() => setAdding(false)}
          onOpen={(id) => (setAdding(false), setEditing(id))}
        />
      )}
      {editUser && <EditInstructor user={editUser} onClose={() => setEditing(null)} />}
    </div>
  )
}

function AddInstructor({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const toast = useResultToast()
  const [f, setF] = useState({ name: '', email: '', phone: '' })
  const [r, setR] = useState<Result<string> | null>(null)
  const submit = async () => {
    const res = await createInstructor(f.name, f.email, f.phone)
    setR(res)
    if (res.ok) {
      toast(res)
      onClose()
    }
  }
  return (
    <Modal title="Add instructor" onClose={onClose}>
      <div className="stack">
        <label className="field">
          Name
          <input
            type="text"
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </label>
        <label className="field">
          Email
          <input
            type="email"
            value={f.email}
            onChange={(e) => setF({ ...f, email: e.target.value })}
          />
        </label>
        <label className="field">
          Phone
          <input
            type="tel"
            placeholder="(805) 555-0123"
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value })}
          />
        </label>
        {r && !r.ok && r.code === 'inactive' ? (
          <Alert kind="warn">
            {r.error}
            <div className="row mt">
              <button
                className="btn sm primary"
                onClick={async () => {
                  toast(await reactivateInstructor(r.userId!))
                  onOpen(r.userId!)
                }}
              >
                Reactivate that account
              </button>
            </div>
          </Alert>
        ) : r && !r.ok ? (
          <Alert kind="error">
            {r.error}
            {r.details && r.details.length > 1 && (
              <ul>
                {r.details.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            )}
          </Alert>
        ) : null}
        <p className="small muted">
          The instructor gets an email invitation to set a password, then enters their weekly
          availability.
        </p>
        <button className="btn primary" onClick={submit}>
          <Mail size={16} /> Create account & send invitation
        </button>
      </div>
    </Modal>
  )
}

function EditInstructor({ user, onClose }: { user: User; onClose: () => void }) {
  const { db, now } = useStore()
  const toast = useResultToast()
  const [f, setF] = useState({
    name: user.name,
    email: user.email,
    phone: user.phone,
    active: user.active,
  })
  const [r, setR] = useState<Result | null>(null)
  const upcoming = db.lessons
    .filter((l) => !l.cancelled && l.start > now && holds(l, user.id))
    .sort((a, b) => a.start - b.start)
  const deactivating = user.active && !f.active

  const save = async () => {
    const res = await updateInstructor(user.id, f)
    setR(res)
    if (res.ok) {
      toast(res)
      onClose()
    }
  }
  return (
    <Modal title={user.name} onClose={onClose}>
      <div className="stack">
        <label className="field">
          Name
          <input
            type="text"
            value={f.name}
            onChange={(e) => setF({ ...f, name: e.target.value })}
          />
        </label>
        <label className="field">
          Email
          <input
            type="email"
            value={f.email}
            onChange={(e) => setF({ ...f, email: e.target.value })}
          />
        </label>
        <label className="field">
          Phone
          <input
            type="tel"
            value={f.phone}
            onChange={(e) => setF({ ...f, phone: e.target.value })}
          />
        </label>
        <label className="field">
          Status
          <select
            value={f.active ? 'active' : 'inactive'}
            onChange={(e) => setF({ ...f, active: e.target.value === 'active' })}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive (stopped working at the school)</option>
          </select>
        </label>
        {deactivating && upcoming.length > 0 && (
          <div className="stack-sm">
            <Alert kind="warn">
              {user.name} has {upcoming.length} upcoming lesson{upcoming.length > 1 ? 's' : ''}.
              Assign each to another instructor or open it to the Available list before saving.
            </Alert>
            {upcoming.map((l) => (
              <Reassign key={l.id} lessonId={l.id} fromId={user.id} />
            ))}
          </div>
        )}
        {r && !r.ok && <Alert kind="error">{r.error}</Alert>}
        <div className="row">
          <button
            className="btn primary"
            onClick={save}
            disabled={deactivating && upcoming.length > 0}
          >
            <Save size={16} /> Save
          </button>
          {user.password == null && user.active ? (
            <button className="btn" onClick={async () => toast(await resendInvite(user.id))}>
              <Mail size={16} /> Resend invitation
            </button>
          ) : user.active ? (
            <button
              className="btn"
              onClick={async () => toast(await sendPasswordReset(user.email))}
            >
              <KeyRound size={16} /> Email password reset link
            </button>
          ) : null}
        </div>
      </div>
    </Modal>
  )
}

function Reassign({ lessonId, fromId }: { lessonId: string; fromId: string }) {
  const { db } = useStore()
  const toast = useResultToast()
  const lesson = db.lessons.find((l) => l.id === lessonId)!
  const [to, setTo] = useState('')
  const sug = suggestInstructors(db, lesson)
  return (
    <div className="pos-box stack-sm">
      <LessonRow lesson={lesson} />
      <div className="row">
        <select value={to} onChange={(e) => setTo(e.target.value)} style={{ flex: 1 }}>
          <option value="">{sug.length ? 'Assign to…' : 'No one free'}</option>
          {sug.map((s) => (
            <option key={s.user.id} value={s.user.id}>
              {s.user.name} ({s.weekCount} this week)
            </option>
          ))}
        </select>
        <button
          className="btn sm primary"
          disabled={!to}
          onClick={async () => toast(await removeFromLesson(lessonId, fromId, to))}
        >
          Assign
        </button>
        <button
          className="btn sm"
          onClick={async () => toast(await removeFromLesson(lessonId, fromId, null))}
        >
          Open to Available
        </button>
      </div>
    </div>
  )
}
