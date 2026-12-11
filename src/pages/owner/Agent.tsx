import { useRef, useState } from 'react'
import {
  BrainCircuit,
  Check,
  ChevronRight,
  CloudSun,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { currentWorkspace, request } from '../../domain/api'
import type { ApiResponse } from '../../domain/api'
import { receive, useStore } from '../../domain/store'
import { isOpen, isUpcoming, userById } from '../../domain/rules'
import { fmtDateTime, fmtRange } from '../../domain/time'
import { Alert, Empty, Tabs } from '../../components/ui'
import type { AgentRun, AgentState, Message } from '../../../supabase/functions/_shared/agent-types'
import type { DB, Lesson } from '../../domain/types'
import type { Conditions } from '../../../supabase/functions/_shared/marine'
import { candidatesFor } from '../../../supabase/functions/_shared/staffing'
import { staffingText } from '../../../supabase/functions/_shared/workflow'
import { fixtures } from '../../../supabase/functions/_shared/fixtures'
import {
  lessonOptionLabel,
  lessonOptions,
  cleanMeetingLocation,
} from '../../../supabase/functions/_shared/presentation'

type Act = (action: string, args?: unknown[]) => Promise<ApiResponse | null>
export default function Agent() {
  const { db, now, agent: raw, connected, error: connectionError } = useStore()
  const state = raw as AgentState | null
  const [tab, setTab] = useState<'review' | 'messages' | 'memory' | 'demo'>('review')
  const [lessonId, setLessonId] = useState('')
  const [historyRun, setHistoryRun] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const flight = useRef(false)
  const readonly = currentWorkspace() === 'demo'
  const lessons = db.lessons
    .filter((l) => isUpcoming(l, now) && !l.missingFields.length && l.positions.some(isOpen))
    .sort((a, b) => a.start - b.start)
  const proposed =
    state?.runs.filter(
      (r) =>
        r.status === 'proposed' &&
        db.lessons.some((l) => l.id === r.lesson_id && l.version === r.data.lessonVersion),
    ) || []
  const selectedId = lessonId || proposed[0]?.lesson_id || lessons[0]?.id
  const selected = db.lessons.find((l) => l.id === selectedId)
  const run = historyRun
    ? state?.runs.find((r) => r.id === historyRun)
    : state?.runs.find((r) => r.lesson_id === selectedId && r.status === 'proposed')
  const work = state?.work?.find(
    (w) => w.lesson_id === selectedId && w.lesson_version === selected?.version,
  )
  async function act(action: string, args: unknown[] = []) {
    if (flight.current) return null
    flight.current = true
    setBusy(true)
    setNotice('')
    setError('')
    try {
      const data = await request(action, args)
      receive(data)
      const result = data.result as { ok?: boolean; error?: string; message?: string } | undefined
      if (result?.ok === false) {
        setError(result.error || result.message || 'The action could not be completed.')
        return null
      }
      setNotice(result?.message || 'Saved.')
      return data
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return null
    } finally {
      flight.current = false
      setBusy(false)
    }
  }
  const selectLesson = (id: string) => {
    setLessonId(id)
    setHistoryRun('')
  }
  function openRun(r: AgentRun) {
    setLessonId(r.lesson_id)
    setHistoryRun(r.id)
    setTab('review')
  }
  return (
    <div className="stack agent-page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Prepared automatically. Reviewed by you.</div>
          <h1 className="ico-text">
            <BrainCircuit /> Scheduling agent
          </h1>
          <p>Review staffing and lesson preparation, then approve the next action.</p>
        </div>
        <span className={`badge ${connected ? 'b-green' : 'b-red'}`}>
          {connected ? 'Supabase connected' : 'Reconnecting'}
        </span>
      </div>
      <div className="agent-overview">
        <div>
          <Sparkles size={19} />
          <b>{proposed.length}</b>
          <span>Ready for review</span>
        </div>
        <div>
          <RefreshCw size={19} />
          <b>
            {state?.work?.filter((w) => ['pending', 'processing'].includes(w.status)).length || 0}
          </b>
          <span>Preparing</span>
        </div>
        <div>
          <Send size={19} />
          <b>{state?.messages.filter((m) => m.status === 'draft' && !m.stale).length || 0}</b>
          <span>Message drafts</span>
        </div>
        <div>
          <ShieldCheck size={19} />
          <b>Approval required</b>
          <span>{state?.integrations.groupme ? 'GroupMe connected' : 'GroupMe setup pending'}</span>
        </div>
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'review', label: 'Review inbox' },
          { value: 'messages', label: 'Daily messages' },
          { value: 'memory', label: 'Saved preferences' },
          { value: 'demo', label: 'Demo & diagnostics' },
        ]}
      />
      {(error || connectionError) && <Alert kind="error">{error || connectionError}</Alert>}
      {notice && <Alert kind="ok">{notice}</Alert>}
      {busy && (
        <div className="agent-working" role="status">
          <RefreshCw className="spin" size={17} /> Working on the server…
        </div>
      )}
      {tab === 'review' && (
        <>
          <p className="muted small">
            New bookings, changes and coverage gaps queue preparation automatically. Availability
            and staffing ratios are fixed rules; AI explains student fit, workload tradeoffs and
            forecast-based preparation. The instructor still accepts separately.
          </p>
          <div className="review-layout">
            <aside className="review-inbox stack-sm" aria-label="Staffing review inbox">
              {!lessons.length && (
                <Empty>No uncovered lessons. New booking proposals will appear here.</Empty>
              )}
              {lessons.map((l) => {
                const ready = proposed.find((r) => r.lesson_id === l.id)
                const job = state?.work?.find(
                  (w) => w.lesson_id === l.id && w.lesson_version === l.version,
                )
                return (
                  <button
                    className={`review-item ${selectedId === l.id ? 'selected' : ''}`}
                    key={l.id}
                    onClick={() => selectLesson(l.id)}
                  >
                    <span className="review-item-heading">
                      {l.clients.length === 1
                        ? `${l.clients[0].firstName} ${l.clients[0].lastName}`
                        : `${l.groupSize} students`}
                      <ChevronRight size={15} />
                    </span>
                    <span>{l.type}</span>
                    <span className="small muted">
                      {fmtDateTime(l.start)} · {cleanMeetingLocation(l.location).split(' – ')[0]}
                    </span>
                    <span
                      className={`badge ${ready ? 'b-green' : job?.status === 'failed' ? 'b-red' : 'b-blue'}`}
                    >
                      {ready
                        ? 'Ready for review'
                        : job?.status === 'processing'
                          ? 'Preparing recommendation'
                          : job?.status === 'failed'
                            ? 'Needs retry'
                            : job?.status === 'ready'
                              ? 'Previously reviewed'
                              : 'Queued for preparation'}
                    </span>
                  </button>
                )
              })}
            </aside>
            <section className="stack">
              {selected && (
                <div className="card lesson-review-heading">
                  <div className="eyebrow">
                    {fmtDateTime(selected.start)} · {fmtRange(selected.start, selected.end)}
                  </div>
                  <h2>
                    {selected.type} · {selected.groupSize} student
                    {selected.groupSize === 1 ? '' : 's'}
                  </h2>
                  <p>{cleanMeetingLocation(selected.location)}</p>
                  <p className="small muted">
                    {selected.clients
                      .map(
                        (c) =>
                          `${c.firstName} ${c.lastName}: age ${c.age ?? 'unknown'}, ${c.skillLevel ?? 'skill unknown'}`,
                      )
                      .join(' · ')}
                  </p>
                </div>
              )}
              {run && selected ? (
                <Review
                  key={run.id + ':' + run.data.turns.length}
                  run={run}
                  lesson={selected}
                  db={db}
                  act={act}
                  busy={busy || readonly}
                  groupme={!!state?.integrations.groupme}
                  now={now - db.demo.clockOffset}
                  onRefined={(r) => {
                    setHistoryRun(r.id)
                  }}
                />
              ) : (
                <div className="card stack">
                  <Empty icon={Sparkles}>
                    {work?.status === 'failed'
                      ? 'Preparation needs another attempt.'
                      : work?.status === 'ready'
                        ? 'This proposal was already handled. Open its history in diagnostics or prepare a fresh review.'
                        : selected
                          ? 'The agent is gathering student, roster and forecast evidence. This page updates automatically.'
                          : 'Your review inbox is clear.'}
                  </Empty>
                  {work?.error && <Alert kind="warn">{work.error}</Alert>}
                  {!readonly && work?.status === 'failed' && (
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => act('retryPreparation', [work.id])}
                    >
                      Retry preparation
                    </button>
                  )}
                  {!readonly && selected && work?.status === 'ready' && (
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={async () => {
                        const data = await act('recommend', [selected.id])
                        if (data) openRun(data.result as AgentRun)
                      }}
                    >
                      Prepare a fresh review
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>
        </>
      )}
      {tab === 'messages' && (
        <Messages
          messages={state?.messages || []}
          busy={busy || readonly}
          enabled={!!state?.integrations.groupme}
          act={act}
        />
      )}
      {tab === 'memory' && <Preferences state={state} act={act} busy={busy || readonly} />}
      {tab === 'demo' && (
        <Diagnostics
          state={state}
          lessons={lessons}
          allLessons={db.lessons}
          busy={busy || readonly}
          act={act}
          onRun={openRun}
          onLoaded={(id) => {
            selectLesson(id)
            setTab('review')
          }}
        />
      )}
    </div>
  )
}
function Review({
  run,
  lesson,
  db,
  act,
  busy,
  groupme,
  now,
  onRefined,
}: {
  run: AgentRun
  lesson: Lesson
  db: DB
  act: Act
  busy: boolean
  groupme: boolean
  now: number
  onRefined: (r: AgentRun) => void
}) {
  const [editing, setEditing] = useState(false),
    [guidance, setGuidance] = useState(''),
    [notify, setNotify] = useState(false)
  const [picks, setPicks] = useState<Record<string, string>>(
    Object.fromEntries(
      run.data.proposal.recommendations.map((r) => [r.positionId, r.instructorId]),
    ),
  )
  const { proposal } = run.data
  const stale =
    lesson.version !== run.data.lessonVersion ||
    !!(run.data.conditions && new Date(run.data.conditions.reviewExpiresAt).getTime() < now)
  const editable = run.status === 'proposed' && !stale
  const changed = proposal.recommendations.some((r) => picks[r.positionId] !== r.instructorId)
  const available = candidatesFor(db, lesson)
  const preview = staffingText(db, lesson, picks, currentWorkspace())
  return (
    <div className="card stack">
      <div className="card-head">
        <h2>Staffing & lesson readiness</h2>
        <span className={`badge ${editable ? 'b-green' : ''}`}>
          {stale
            ? 'Refresh required'
            : run.status === 'proposed'
              ? 'Ready for your review'
              : run.status}
        </span>
      </div>
      {stale && (
        <Alert kind="warn">
          This lesson or its forecast evidence has changed. Prepare a fresh recommendation before
          approving.
        </Alert>
      )}
      <p className="agent-summary">{proposal.summary}</p>
      {proposal.question && <Alert kind="warn">{proposal.question}</Alert>}
      {proposal.recommendations.map((r, i) => (
        <div className="agent-recommendation" key={r.positionId}>
          <div className="row">
            <span className="avatar">{i + 1}</span>
            <b>{userById(db, picks[r.positionId] || r.instructorId)?.name || r.instructorId}</b>
          </div>
          <p>{r.reason}</p>
          <p className="small muted">
            <b>Tradeoff:</b> {r.tradeoff}
          </p>
          {editing && editable && (
            <label className="field">
              Choose another eligible instructor
              <select
                value={picks[r.positionId]}
                onChange={(e) => setPicks({ ...picks, [r.positionId]: e.target.value })}
              >
                {available.map((c) => (
                  <option value={c.id} key={c.id}>
                    {c.name} · {c.dailyCount} lessons that day
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      ))}
      {changed && (
        <Alert kind="info">
          You changed the instructor. The rationale above describes the original AI choice. Refine
          the recommendation to update its justification, or approve your own edited selection.
        </Alert>
      )}
      {proposal.readiness && (
        <section className="readiness stack-sm">
          <h3>Lesson preparation</h3>
          <p>
            <b>Student focus:</b> {proposal.readiness.studentFocus}
          </p>
          <p>
            <b>Conditions and preparation:</b> {proposal.readiness.conditionsImpact}
          </p>
          {proposal.readiness.conditionsActions?.map((item, i) => (
            <div className="agent-recommendation" key={i}>
              <p className="small muted">
                <b>Forecast evidence:</b> {item.evidence}
              </p>
              <p>
                <b>Preparation adjustment:</b> {item.action}
              </p>
            </div>
          ))}
          <ul>
            {proposal.readiness.preparation.map((p, i) => (
              <li key={i}>{p.replaceAll('reviewExpiresAt', 'the review deadline')}</li>
            ))}
          </ul>
          <h3>Manager checks</h3>
          <ul>
            {proposal.readiness.managerChecks.map((p, i) => (
              <li key={i}>{p.replaceAll('reviewExpiresAt', 'the review deadline')}</li>
            ))}
          </ul>
          <p className="small muted">
            <b>Alternative:</b>{' '}
            {proposal.readiness.alternative.instructorId
              ? userById(db, proposal.readiness.alternative.instructorId)?.name + ': '
              : ''}
            {proposal.readiness.alternative.reason}
          </p>
        </section>
      )}
      {run.data.conditions && <Forecast conditions={run.data.conditions} />}
      <p className="small muted">
        Preparation suggestions use regional forecasts and demo teaching guidelines. The manager
        assesses the actual teaching spot and approves any relocation, cancellation or change to the
        lesson.
      </p>
      <details className="notification-preview" open={notify}>
        <summary>Proposed team notification · configured GroupMe test group</summary>
        <p className="message-body">{preview}</p>
        <p className="small muted">
          This is a group post, not a private DM. No customer contact details are included.
        </p>
      </details>
      {editing && editable && (
        <div className="stack-sm">
          <label className="field">
            Change the recommendation
            <textarea
              value={guidance}
              onChange={(e) => setGuidance(e.target.value)}
              rows={3}
              maxLength={2000}
              placeholder="For this run, exclude the recommended instructor and explain the next-best eligible option."
            />
          </label>
          <button
            className="btn"
            disabled={busy || !guidance.trim()}
            onClick={async () => {
              const data = await act('recommend', [lesson.id, guidance, run.data.model, run.id])
              if (data) onRefined(data.result as AgentRun)
            }}
          >
            Refine same run
          </button>
        </div>
      )}
      {editable && (
        <>
          <label className="check-row">
            <input
              type="checkbox"
              checked={notify}
              disabled={!groupme || busy}
              onChange={(e) => setNotify(e.target.checked)}
            />{' '}
            Also post the notification above to the configured GroupMe group
          </label>
          <div className="row wrap">
            <button
              className="btn primary"
              disabled={busy || !proposal.recommendations.length}
              onClick={() => act('approveProposal', [run.id, picks, notify])}
            >
              <Check size={16} />
              {notify ? 'Approve, assign & notify' : 'Approve & assign'}
            </button>
            <button className="btn" disabled={busy} onClick={() => setEditing(!editing)}>
              Edit
            </button>
            <button className="btn" disabled={busy} onClick={() => act('rejectProposal', [run.id])}>
              <X size={16} />
              Reject
            </button>
          </div>
        </>
      )}
      {stale && run.status !== 'approved' && (
        <button
          className="btn"
          disabled={busy}
          onClick={async () => {
            const data = await act('recommend', [lesson.id])
            if (data) onRefined(data.result as AgentRun)
          }}
        >
          <RefreshCw size={16} />
          Refresh recommendation
        </button>
      )}
      <details className="agent-evidence">
        <summary>Evidence, memory & execution details</summary>
        <div className="stack-sm mt">
          <p>
            Prepared {run.data.trigger === 'automatic' ? 'automatically' : 'at manager request'} ·{' '}
            {run.data.model} · {(run.data.elapsedMs / 1000).toFixed(1)} seconds · estimated $
            {run.data.estimatedCost.toFixed(5)}
          </p>
          <p>
            Skill loaded: {run.data.skillLoaded ? 'yes' : 'no'} ·{' '}
            <code>SHA-256 {run.data.skillHash.slice(0, 16)}…</code>
          </p>
          <p>
            {run.data.proposal.memoryUsed.length} saved preferences applied ·{' '}
            {run.data.turns.length} manager turn(s) retained
          </p>
          {run.data.turns.map((t, i) => (
            <p key={i}>
              <b>Manager:</b> {t.text || 'Automatic preparation; no additional guidance.'}
            </p>
          ))}
          {run.data.memories.map((m) => (
            <p key={m.id}>
              <b>
                {proposal.memoryUsed.includes(m.id) ? 'Applied preference' : 'Available preference'}
                :
              </b>{' '}
              {m.text}
            </p>
          ))}
          <p className="small muted">
            Time includes forecast and AI calls. Token cost excludes hosting and human review.
            Instructor preferences do not establish qualifications.
          </p>
        </div>
      </details>
    </div>
  )
}
function Forecast({ conditions: c }: { conditions: Conditions }) {
  const range = (v: [number, number] | undefined, unit: string) =>
    v ? `${v[0]}${v[0] === v[1] ? '' : '–' + v[1]} ${unit}` : 'Unavailable'
  return (
    <section className="forecast-card stack-sm">
      <div className="card-head">
        <h3 className="ico-text">
          <CloudSun size={18} /> Forecast evidence
        </h3>
        <span className={`badge ${c.status === 'ok' ? 'b-green' : 'b-blue'}`}>
          {c.status === 'ok' ? 'Both sources available' : c.status}
        </span>
      </div>
      <p>
        {c.location?.name || 'Unmapped beach'} · {fmtDateTime(c.start)}–
        {fmtRange(c.start, c.end).split(' – ')[1]} · {c.samples} hourly samples
      </p>
      <div className="forecast-grid">
        <div>
          <span>Modelled waves</span>
          <b>{range(c.waveHeightM, 'm')}</b>
        </div>
        <div>
          <span>Wave period</span>
          <b>{range(c.wavePeriodS, 's')}</b>
        </div>
        <div>
          <span>Wind</span>
          <b>{range(c.windKmh, 'km/h')}</b>
        </div>
        <div>
          <span>Gusts</span>
          <b>{range(c.gustKmh, 'km/h')}</b>
        </div>
        <div>
          <span>Air temperature</span>
          <b>{range(c.airTemperatureC, '°C')}</b>
        </div>
        <div>
          <span>Rain probability</span>
          <b>{range(c.precipitationProbabilityPct, '%')}</b>
        </div>
      </div>
      <p className="small muted">
        Retrieved {fmtDateTime(new Date(c.queriedAt).getTime())}. Modelled offshore wave heights do
        not describe breaking surf at the teaching spot.
      </p>
      <details>
        <summary>Sources & limitations</summary>
        {c.sources.map((s) => (
          <p key={s.kind} className="small">
            <a href={s.url} target="_blank" rel="noreferrer">
              Open-Meteo {s.kind}
            </a>
            : {s.note}
          </p>
        ))}
        {c.limitations.map((l, i) => (
          <p className="small muted" key={i}>
            {l}
          </p>
        ))}
        <p className="small muted">
          Source: Open-Meteo · CC BY 4.0. Review expires{' '}
          {fmtDateTime(new Date(c.reviewExpiresAt || c.queriedAt).getTime())}.
        </p>
      </details>
    </section>
  )
}
function Preferences({ state, act, busy }: { state: AgentState | null; act: Act; busy: boolean }) {
  const [adding, setAdding] = useState(false),
    [text, setText] = useState('')
  return (
    <section className="card stack">
      <div className="card-head">
        <h2>Preferences remembered across sessions</h2>
        <button className="btn" disabled={busy} onClick={() => setAdding(!adding)}>
          Add preference
        </button>
      </div>
      <p className="muted">
        Save durable owner guidance once. New runs retrieve it automatically; availability and
        conflicts still take priority. Identical preferences are saved once.
      </p>
      {adding && (
        <div className="stack-sm">
          <label className="field">
            Approved preference
            <textarea
              rows={3}
              maxLength={1000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="For synthetic student Demo N4, prioritize an eligible instructor who prefers teaching beginner children."
            />
          </label>
          <button
            className="btn primary"
            disabled={busy || !text.trim()}
            onClick={async () => {
              if (await act('saveMemory', [text])) {
                setText('')
                setAdding(false)
              }
            }}
          >
            Save for future runs
          </button>
        </div>
      )}
      {!state?.memories.length ? (
        <Empty>No saved preferences in this workspace.</Empty>
      ) : (
        state.memories.map((m) => (
          <div className="agent-recommendation" key={m.id}>
            <p>{m.text}</p>
            <div className="row">
              <span className="small muted">
                Saved {fmtDateTime(new Date(m.created_at).getTime())}
              </span>
              <button
                className="btn sm ghost"
                disabled={busy}
                onClick={() => act('deleteMemory', [m.id])}
              >
                <Trash2 size={14} />
                Archive preference
              </button>
            </div>
          </div>
        ))
      )}
    </section>
  )
}
function Messages({
  messages,
  busy,
  enabled,
  act,
}: {
  messages: Message[]
  busy: boolean
  enabled: boolean
  act: Act
}) {
  const [selected, setSelected] = useState<string[]>([]),
    [edits, setEdits] = useState<Record<string, string>>({})
  const drafts = messages.filter((m) => m.status === 'draft')
  const sendable = drafts.filter((m) => selected.includes(m.id) && !m.stale)
  return (
    <div className="stack">
      <Alert kind="info">
        Next-day digests are prepared automatically at 8 p.m. Pacific. Review the exact text and
        destination before delivery. GroupMe posts go to the configured team group; instructors see
        private schedules after signing in.
      </Alert>
      <div className="card stack">
        <div className="card-head">
          <h2>Review outbound messages</h2>
          <button className="btn" disabled={busy} onClick={() => act('draftSummaries')}>
            Preview tomorrow now
          </button>
        </div>
        <p className="small muted">
          Select up to three messages for one batch approval. Changed schedules invalidate their
          earlier drafts.
        </p>
        <button
          className="btn primary"
          disabled={
            busy ||
            !enabled ||
            !sendable.length ||
            sendable.length > 3
          }
          onClick={async () => {
            const result = await act('sendMessageBatch', [
              sendable.map((m) => ({ id: m.id, text: edits[m.id] ?? m.text })),
            ])
            if (result) setSelected([])
          }}
        >
          <Send size={16} />
          Approve & send selected ({sendable.length})
        </button>
      </div>
      {!drafts.length && <Empty>No drafts waiting for review.</Empty>}
      <div className="agent-message-grid">
        {drafts.map((m) => (
          <MessageCard
            key={m.id}
            message={m}
            selected={selected.includes(m.id)}
            busy={busy}
            text={edits[m.id] ?? m.text}
            onText={(text) => setEdits({ ...edits, [m.id]: text })}
            onSelect={(value) =>
              setSelected(value ? [...selected, m.id] : selected.filter((id) => id !== m.id))
            }
            act={act}
          />
        ))}
      </div>
      <details className="card">
        <summary>Delivery history ({messages.filter((m) => m.status !== 'draft').length})</summary>
        <div className="stack-sm mt">
          {messages
            .filter((m) => m.status !== 'draft')
            .map((m) => (
              <div key={m.id}>
                <b>{m.status}</b> · {m.kind} · {fmtDateTime(new Date(m.created_at).getTime())}
                {m.provider_status ? ` · provider HTTP ${m.provider_status}` : ''}
                {m.status === 'unknown' && (
                  <Alert kind="warn">
                    Delivery uncertain. Check GroupMe before preparing another message.
                  </Alert>
                )}
                <p className="small message-body">{m.text}</p>
              </div>
            ))}
        </div>
      </details>
    </div>
  )
}
function MessageCard({
  message: m,
  selected,
  busy,
  text,
  onText,
  onSelect,
  act,
}: {
  message: Message
  selected: boolean
  busy: boolean
  text: string
  onText: (text: string) => void
  onSelect: (value: boolean) => void
  act: Act
}) {
  const [editing, setEditing] = useState(false)
  return (
    <section className="card stack">
      <div className="card-head">
        <h3>{m.kind === 'summary' ? 'Next-day team digest' : 'Assignment notification'}</h3>
        <span className={`badge ${m.stale ? 'b-red' : 'b-blue'}`}>
          {m.stale ? 'Outdated' : 'Draft'}
        </span>
      </div>
      <p className="small muted">Destination: configured GroupMe test group</p>
      {editing ? (
        <label className="field">
          Edit this message
          <textarea
            rows={6}
            maxLength={1000}
            value={text}
            onChange={(e) => onText(e.target.value)}
          />
        </label>
      ) : (
        <p className="message-body">{text}</p>
      )}
      {m.stale ? (
        <Alert kind="warn">
          The schedule changed. Refresh the daily digest or prepare a new staffing notification
          before sending.
        </Alert>
      ) : (
        <label className="check-row">
          <input
            type="checkbox"
            checked={selected}
            disabled={busy}
            onChange={(e) => onSelect(e.target.checked)}
          />
          Include in reviewed batch
        </label>
      )}
      <div className="row">
        <button
          className="btn sm"
          disabled={busy || !!m.stale}
          onClick={() => setEditing(!editing)}
        >
          {editing ? 'Done editing' : 'Edit'}
        </button>
        <button className="btn sm" disabled={busy} onClick={() => act('rejectMessage', [m.id])}>
          Reject
        </button>
      </div>
    </section>
  )
}
function Diagnostics({
  state,
  lessons,
  allLessons,
  busy,
  act,
  onRun,
  onLoaded,
}: {
  state: AgentState | null
  lessons: Lesson[]
  allLessons: Lesson[]
  busy: boolean
  act: Act
  onRun: (r: AgentRun) => void
  onLoaded: (id: string) => void
}) {
  const [lessonId, setLessonId] = useState(''),
    [model, setModel] = useState('claude-haiku-5-5')
  const [custom, setCustom] = useState('')
  const practice = currentWorkspace() === 'practice'
  return (
    <div className="stack">
      <Alert kind="info">
        These are rehearsal and inspection controls. Normal bookings prepare automatically in the
        review inbox. FareHarbor is simulated; Supabase, AI and forecast services are live.
      </Alert>
      <section className="card stack">
        <div className="card-head">
          <h2>Grading cases · N1–N5 and E1–E3</h2>
          {!practice && (
            <a className="btn primary" href="?workspace=practice#/agent">
              Open Practice workspace
            </a>
          )}
        </div>
        <p className="muted small">
          Cases stay in Practice. Reopening an unfinished case reuses it. A complete case may create
          a fresh exercise. Allow preparation to finish before reviewing.
        </p>
        <div className="agent-message-grid">
          {fixtures.map((c) => (
            <section className="grading-case stack-sm" key={c.id}>
              <h3>
                {c.id} · {c.title}
              </h3>
              <p>{c.feature}</p>
              <p className="small muted">
                {c.size} student(s), age {c.age}, {c.skill}. {c.days} days ahead. {c.notes}
              </p>
              <button
                className="btn"
                disabled={busy || !practice}
                onClick={async () => {
                  const data = await act('loadCase', [c.id])
                  if (data) {
                    const result = data.result as { value: { lessonId: string } }
                    if (c.id !== 'E1') onLoaded(result.value.lessonId)
                  }
                }}
              >
                Load {c.id}
              </button>
            </section>
          ))}
        </div>
      </section>
      <details className="card">
        <summary>Model comparison & manual preparation</summary>
        <div className="stack mt">
          <label className="field">
            Lesson
            <select value={lessonId} onChange={(e) => setLessonId(e.target.value)}>
              <option value="">Choose an uncovered lesson</option>
              {lessonOptions(lessons).map(({ lesson: l, label }) => (
                <option value={l.id} key={l.id}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Model
            <select value={model} onChange={(e) => setModel(e.target.value)}>
              {(state?.models || []).map((m) => (
                <option value={m} key={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <button
            className="btn"
            disabled={busy || !lessonId}
            onClick={async () => {
              const data = await act('recommend', [lessonId, '', model])
              if (data) onRun(data.result as AgentRun)
            }}
          >
            Prepare comparison run
          </button>
          <p className="small muted">
            Forecast values are live and can change. Published comparisons report their dataset and
            timing boundaries.
          </p>
        </div>
      </details>
      <details className="card">
        <summary>Execution history ({state?.runs.length || 0})</summary>
        <div className="table-wrap mt">
          <table>
            <thead>
              <tr>
                <th>Lesson</th>
                <th>Model</th>
                <th>Time / cost</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {state?.runs.map((r) => (
                <tr key={r.id}>
                  <td>
                    {lessonOptionLabel(
                      allLessons.find((l) => l.id === r.lesson_id) ||
                        ({
                          start: new Date(r.created_at).getTime(),
                          type: 'Recorded lesson',
                          groupSize: 0,
                          clients: [],
                          location: '',
                          bookingNumber: '',
                        } as unknown as Lesson),
                    )}
                  </td>
                  <td>{r.data.model.replace('claude-', '')}</td>
                  <td>
                    {(r.data.elapsedMs / 1000).toFixed(1)}s · ${r.data.estimatedCost.toFixed(5)}
                  </td>
                  <td>{r.status}</td>
                  <td>
                    <button className="btn sm" onClick={() => onRun(r)}>
                      Inspect
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details className="card">
        <summary>Optional custom team update</summary>
        <div className="stack mt">
          <label className="field">
            Draft text
            <textarea
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              maxLength={1000}
              rows={3}
            />
          </label>
          <button
            className="btn"
            disabled={busy || !custom.trim()}
            onClick={async () => {
              if (await act('draftGroupMe', [custom])) setCustom('')
            }}
          >
            Save draft for review
          </button>
        </div>
      </details>
    </div>
  )
}
