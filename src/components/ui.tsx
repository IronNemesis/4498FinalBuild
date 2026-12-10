import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  CircleCheck,
  CircleX,
  Clock,
  Info,
  MapPin,
  OctagonAlert,
  TriangleAlert,
  Undo2,
  User,
  Users,
  Waves,
  X,
} from 'lucide-react'
import { undoAction } from '../domain/ops'
import type { Lesson, LessonStatus, Result } from '../domain/types'
import { fmtDuration, fmtRange } from '../domain/time'
import { holds, instructorIds, lessonStatus, openCount, userById } from '../domain/rules'
import { useStore } from '../domain/store'

export function StatusBadge({ status }: { status: LessonStatus }) {
  const cls = status === 'Needs review' ? 'b-Needs' : `b-${status}`
  return (
    <span className={`badge ${cls}`}>
      <span className="dot" />
      {status}
    </span>
  )
}

export function Alert({
  kind = 'info',
  children,
}: {
  kind?: 'info' | 'warn' | 'error' | 'ok'
  children: ReactNode
}) {
  const Icon = { info: Info, warn: TriangleAlert, error: OctagonAlert, ok: CircleCheck }[kind]
  return (
    <div className={`alert ${kind}`} role={kind === 'error' ? 'alert' : undefined}>
      <Icon size={17} />
      <div>{children}</div>
    </div>
  )
}

export function ResultAlert({ result }: { result: Result<unknown> | null }) {
  if (!result) return null
  if (result.ok) return result.message ? <Alert kind="ok">{result.message}</Alert> : null
  return (
    <Alert kind="error">
      {result.error}
      {result.details && result.details.length > 1 && (
        <ul>
          {result.details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
    </Alert>
  )
}

export function Empty({
  icon: Icon = Waves,
  children,
}: {
  icon?: LucideIcon
  children: ReactNode
}) {
  return (
    <div className="empty">
      <div className="ring">
        <Icon size={20} />
      </div>
      {children}
    </div>
  )
}

export function Countdown({ to }: { to: number }) {
  const { now } = useStore()
  const left = to - now
  return (
    <span className={`countdown ${left < 6 * 3_600_000 ? 'hot' : ''}`}>
      {left <= 0 ? 'passed' : fmtDuration(left)}
    </span>
  )
}

export function LessonRow({
  lesson,
  me,
  onClick,
  selected,
  extra,
  urgent,
}: {
  lesson: Lesson
  me?: string
  onClick?: () => void
  selected?: boolean
  extra?: ReactNode
  urgent?: boolean
}) {
  const { db, now } = useStore()
  const status = lessonStatus(lesson, now)
  const ids = instructorIds(lesson)
  const open = openCount(lesson)
  const mine = me ? holds(lesson, me) : false
  return (
    <button
      type="button"
      className={`lesson-row ${selected ? 'selected' : ''} ${mine ? 'mine' : ''} ${urgent ? 'urgent' : ''} ${onClick ? '' : 'static'}`}
      onClick={onClick}
    >
      <DateTile at={lesson.start} />
      <div className="lesson-main">
        <div className="title">
          {lesson.type}
          {mine && <span className="badge b-mine">You</span>}
          {lesson.positions.length > 1 && (
            <span className="badge b-blue">{lesson.positions.length} instructors</span>
          )}
        </div>
        <div className="meta">
          <span className="num">
            <Clock size={13} />
            {fmtRange(lesson.start, lesson.end)}
          </span>
          <span>
            {lesson.groupSize > 1 ? <Users size={13} /> : <User size={13} />}
            {lesson.groupSize} student{lesson.groupSize === 1 ? '' : 's'}
          </span>
          <span className="loc">
            <MapPin size={13} />
            {lesson.location || 'Location not provided'}
          </span>
        </div>
        <div className="meta">
          <span className={ids.length ? '' : 'none'}>
            {ids.length ? ids.map((id) => userById(db, id)?.name).join(' & ') : 'No instructor yet'}
            {open > 0 && ids.length > 0 && status !== 'Cancelled' && ` · ${open} open`}
          </span>
        </div>
        {extra && <div className="extra">{extra}</div>}
      </div>
      <div className="lesson-side">
        <StatusBadge status={status} />
      </div>
    </button>
  )
}

export function DateTile({ at }: { at: number }) {
  const d = new Date(at)
  return (
    <div className="datetile" aria-hidden="true">
      <span className="w">{d.toLocaleDateString('en-US', { weekday: 'short' })}</span>
      <span className="d">{d.getDate()}</span>
      <span className="m">{d.toLocaleDateString('en-US', { month: 'short' })}</span>
    </div>
  )
}

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-label={title}>
        <div className="modal-head">
          <h2>{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* Toasts */
interface ToastAction {
  label: string
  run: () => void | Promise<void>
}
interface Toast {
  id: number
  text: string
  error?: boolean
  action?: ToastAction
}
type Push = (text: string, error?: boolean, action?: ToastAction) => void
const ToastCtx = createContext<Push>(() => {})

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), [])
  const push = useCallback<Push>(
    (text, error, action) => {
      const id = Date.now() + Math.random()
      setToasts((t) => [...t, { id, text, error, action }])
      // Leave time to reach the Undo button.
      setTimeout(() => dismiss(id), action ? 9000 : 4200)
    },
    [dismiss],
  )
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.error ? 'error' : ''}`}>
            {t.error ? <CircleX size={17} /> : <CircleCheck size={17} />}
            <div className="flex-1">{t.text}</div>
            {t.action && (
              <button
                className="btn sm"
                onClick={() => {
                  dismiss(t.id)
                  t.action!.run()
                }}
              >
                <Undo2 size={14} /> {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)

/** Show a Result as a toast, with an Undo button when the action can be reversed. Returns result.ok. */
export function useResultToast() {
  const toast = useToast()
  return (r: Result<unknown>) => {
    if (r.ok) {
      const undo = r.undo
      toast(
        r.message ?? 'Saved.',
        false,
        undo && {
          label: 'Undo',
          run: async () => {
            const u = await undoAction(undo)
            if (u.ok) toast(u.message ?? 'Undone.')
            else toast(u.error, true)
          },
        },
      )
    } else toast(r.error, true)
    return r.ok
  }
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string }[]
}) {
  return (
    <div className="tabs" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          className={value === o.value ? 'on' : ''}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** On narrow screens the detail panel sits under the list: scroll it into view after a selection. */
export function revealDetail() {
  if (window.innerWidth >= 760) return
  setTimeout(
    () => document.getElementById('detail')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    60,
  )
}
