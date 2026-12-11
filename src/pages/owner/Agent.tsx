import {
  lessonOptions,
  cleanMeetingLocation,
} from '../../../supabase/functions/_shared/presentation'
import { fixtures } from '../../../supabase/functions/_shared/fixtures'
import { useState, useRef } from 'react'
import {
  BrainCircuit,
  Check,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { request } from '../../domain/api'
import { receive, useStore } from '../../domain/store'
import { isOpen, isUpcoming, userById, freeInstructorsFor } from '../../domain/rules'
import { fmtDate, fmtRange } from '../../domain/time'
import { Alert, Empty, Tabs } from '../../components/ui'
import type { AgentRun, AgentState, Message } from '../../../supabase/functions/_shared/agent-types'

export default function Agent() {
  const { db, now, agent: raw, connected, error: connectionError } = useStore()
  const state = raw as AgentState | null
  const lessons = db.lessons
    .filter((l) => isUpcoming(l, now) && !l.missingFields.length && l.positions.some(isOpen))
    .sort((a, b) => a.start - b.start)
  const [tab, setTab] = useState<'staffing' | 'memory' | 'messages' | 'activity' | 'cases'>(
    'staffing',
  )
  const [lessonId, setLessonId] = useState('')
  const [instructions, setInstructions] = useState('')
  const [model, setModel] = useState('claude-haiku-5-5')
  const [runId, setRunId] = useState('')
  const [memory, setMemory] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const inFlight = useRef(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [picks, setPicks] = useState<Record<string, string>>({})
  const selected = db.lessons.find((l) => l.id === lessonId)
  const run = state?.runs.find((r) => r.id === runId)
  async function act(action: string, args: unknown[] = []) {
    if (inFlight.current) return null
    inFlight.current = true
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const data = await request(action, args)
      receive(data)
      const result = data.result as { message?: string } | undefined
      setNotice(result?.message || 'Saved.')
      return data
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return null
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  function openRun(r: AgentRun) {
    setRunId(r.id)
    setLessonId(r.lesson_id)
    setModel(r.data.model)
    setPicks(
      Object.fromEntries(
        r.data.proposal.recommendations.map((p) => [p.positionId, p.instructorId]),
      ),
    )
    setTab('staffing')
  }
  async function generate(refine = false) {
    const response = await act('recommend', [
      lessonId,
      instructions,
      model,
      refine ? runId : undefined,
    ])
    if (response) {
      openRun(response.result as AgentRun)
      setInstructions('')
      setNotice(
        'Recommendation ready. Review the evidence and edit the selection before approving.',
      )
    }
  }
  return (
    <div className="stack agent-page">
      <div className="page-head">
        <div>
          <div className="eyebrow">Human judgment, supported by AI</div>
          <h1 className="ico-text">
            <BrainCircuit /> Scheduling agent
          </h1>
          <p>Recommend instructors, review decisions, and keep every action accountable.</p>
        </div>
        <span className={`badge ${connected ? 'b-green' : 'b-red'}`}>
          {connected ? 'Supabase connected' : 'Reconnecting'}
        </span>
      </div>
      {connectionError && <Alert kind="error">{connectionError}</Alert>}
      <div className="agent-overview">
        <div>
          <Sparkles size={19} />
          <b>{state?.runs.filter((r) => r.status === 'proposed').length || 0}</b>
          <span>Proposals to review</span>
        </div>
        <div>
          <BrainCircuit size={19} />
          <b>{state?.memories.length || 0}</b>
          <span>Saved preferences</span>
        </div>
        <div>
          <Send size={19} />
          <b>{state?.messages.filter((m) => m.status === 'draft').length || 0}</b>
          <span>Message drafts</span>
        </div>
        <div>
          <ShieldCheck size={19} />
          <b>Review first</b>
          <span>{state?.integrations.groupme ? 'GroupMe connected' : 'GroupMe setup pending'}</span>
        </div>
      </div>
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'staffing', label: 'Recommend & review' },
          { value: 'memory', label: 'Memory' },
          { value: 'messages', label: 'Messages' },
          { value: 'activity', label: 'Run history' },
          { value: 'cases', label: 'Grading cases' },
        ]}
      />
      {error && <Alert kind="error">{error}</Alert>}
      {notice && <Alert kind="ok">{notice}</Alert>}
      {busy && (
        <div className="agent-working" role="status">
          <RefreshCw size={17} className="spin" /> Working on the server… your schedule stays
          unchanged until the action succeeds.
        </div>
      )}
      {tab === 'staffing' && (
        <div className="agent-columns">
          <section className="card stack">
            <div className="card-head">
              <h2>Make a staffing decision</h2>
              <span className="badge b-blue">Owner review</span>
            </div>
            <label className="field">
              Lesson
              <select
                value={lessonId}
                onChange={(e) => {
                  setLessonId(e.target.value)
                  setRunId('')
                  setPicks({})
                }}
              >
                <option value="">Choose a lesson with an open position</option>
                {lessonOptions(lessons).map(({ lesson: l, label }) => (
                  <option key={l.id} value={l.id}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            {selected && (
              <div className="agent-facts">
                <b>{selected.type}</b>
                <span>
                  {fmtDate(selected.start)} · {fmtRange(selected.start, selected.end)}
                </span>
                <span>{cleanMeetingLocation(selected.location)}</span>
                <span>
                  {selected.groupSize} students · {selected.positions.filter(isOpen).length} open
                  instructor positions
                </span>
                <span>
                  {selected.clients
                    .map(
                      (c) =>
                        `${c.firstName} ${c.lastName} (${c.age ?? '?'}; ${c.skillLevel ?? 'unknown'})`,
                    )
                    .join(', ')}
                </span>
              </div>
            )}
            <label className="field">
              Model
              <select value={model} onChange={(e) => setModel(e.target.value)}>
                <option value="claude-haiku-5-5">Claude Haiku 5.5 · economical</option>
                <option value="claude-sonnet-5-5">Claude Sonnet 5.5 · comparison</option>
              </select>
            </label>
            <label className="field">
              {run ? 'Refine this run' : 'Manager guidance'}
              <textarea
                rows={4}
                maxLength={2000}
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="For this lesson, weigh beginner experience more heavily than workload. Explain the tradeoff."
              />
            </label>
            <p className="muted small">
              The agent checks availability and conflicts first. Maximum daily lessons stays a
              preference. Recommendations never send a message or confirm an instructor.
            </p>
            <div className="row wrap">
              <button
                className="btn primary"
                disabled={busy || !lessonId}
                onClick={() => generate(false)}
              >
                <Sparkles size={16} /> Start new run
              </button>
              {run?.status === 'proposed' && (
                <button
                  className="btn"
                  disabled={busy || !instructions.trim()}
                  onClick={() => generate(true)}
                >
                  Refine same run
                </button>
              )}
            </div>
            {state && !state.integrations.ai && (
              <Alert kind="warn">
                Add the Anthropic API key to Supabase Secrets to enable live AI recommendations.
              </Alert>
            )}
          </section>
          <section className="card stack">
            {!run ? (
              <Empty icon={BrainCircuit}>
                Choose a lesson and start a run. Your recommendation and its supporting evidence
                will appear here.
              </Empty>
            ) : (
              <>
                <div className="card-head">
                  <h2>Recommendation</h2>
                  <span className="badge">{run.status}</span>
                </div>
                <p className="agent-summary">{run.data.proposal.summary}</p>
                {run.data.proposal.question && (
                  <Alert kind="warn">{run.data.proposal.question}</Alert>
                )}
                {run.data.proposal.recommendations.map((r, i) => (
                  <div className="agent-recommendation" key={r.positionId}>
                    <div className="row">
                      <span className="avatar">{i + 1}</span>
                      <b>{userById(db, r.instructorId)?.name || r.instructorId}</b>
                    </div>
                    <p>{r.reason}</p>
                    {run.data.candidateFacts?.find((c) => c.id === r.instructorId) && (
                      <p className="small muted">
                        Verified at recommendation:{' '}
                        {run.data.candidateFacts.find((c) => c.id === r.instructorId)!.dailyCount}{' '}
                        lessons that day ·{' '}
                        {run.data.candidateFacts.find((c) => c.id === r.instructorId)!.last30Days}{' '}
                        in the preceding 30 days.
                      </p>
                    )}
                    <p className="small muted">
                      <b>Tradeoff:</b> {r.tradeoff || 'No additional tradeoff reported.'}
                    </p>
                    {selected && run.status === 'proposed' && (
                      <label className="field">
                        Edit instructor
                        <select
                          value={picks[r.positionId] || r.instructorId}
                          onChange={(e) => setPicks({ ...picks, [r.positionId]: e.target.value })}
                        >
                          {freeInstructorsFor(db, selected).map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                ))}
                <div className="agent-proof">
                  <span>
                    <ShieldCheck size={15} /> Skill loaded this invocation
                  </span>
                  <code>SHA-256 {run.data.skillHash.slice(0, 16)}…</code>
                  {run.data.marine && (
                    <span>
                      External tool: {run.data.marine.provider} ·{' '}
                      {run.data.marine.status === 'ok'
                        ? `${run.data.marine.waveHeightM} m waves / ${run.data.marine.wavePeriodS} s period`
                        : 'unavailable — no conditions assumed'}
                    </span>
                  )}
                  <span>{run.data.turns.length} manager turn(s) retained in this run</span>
                  <span>{run.data.proposal.memoryUsed.length} saved preference(s) applied</span>
                  <span>
                    {(run.data.elapsedMs / 1000).toFixed(1)} seconds ·{' '}
                    {run.data.inputTokens + run.data.outputTokens} tokens · est. $
                    {run.data.estimatedCost.toFixed(5)}
                  </span>
                  <small>
                    Cost estimate uses published per-token rates; excludes hosting and tool costs.
                  </small>
                </div>
                {run.data.turns.length > 0 && (
                  <details>
                    <summary>Run context & saved evidence</summary>
                    <div className="stack-sm mt">
                      {run.data.turns.map((t, i) => (
                        <p key={i}>
                          <b>Manager:</b> {t.text || '(No additional guidance)'}
                        </p>
                      ))}
                      {run.data.memories.map((m) => (
                        <p key={m.id}>
                          <b>
                            {run.data.proposal.memoryUsed.includes(m.id)
                              ? 'Applied memory'
                              : 'Available memory'}
                            :
                          </b>{' '}
                          {m.text}
                        </p>
                      ))}
                    </div>
                  </details>
                )}
                {run.status === 'proposed' && (
                  <div className="row wrap">
                    <button
                      className="btn primary"
                      disabled={busy || !run.data.proposal.recommendations.length}
                      onClick={() => act('approveProposal', [run.id, picks])}
                    >
                      <Check size={16} /> Approve & assign
                    </button>
                    <button
                      className="btn"
                      disabled={busy}
                      onClick={() => act('rejectProposal', [run.id])}
                    >
                      <X size={16} /> Reject proposal
                    </button>
                  </div>
                )}
                {run.data.marine && (
                  <p className="small muted">
                    {run.data.marine.note}{' '}
                    <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                      Open-Meteo
                    </a>
                  </p>
                )}
                <p className="small muted">
                  Approval sends an in-app assignment request. The instructor must accept. Any
                  GroupMe message is held as a draft for separate review.
                </p>
              </>
            )}
          </section>
        </div>
      )}
      {tab === 'memory' && (
        <div className="agent-columns">
          <section className="card stack">
            <h2>Remember an approved preference</h2>
            <p>
              Saved preferences are retrieved in later runs and fresh sign-in sessions. They never
              override availability or conflicts.
            </p>
            <label className="field">
              Preference
              <textarea
                rows={4}
                value={memory}
                maxLength={1000}
                onChange={(e) => setMemory(e.target.value)}
                placeholder="When eligible, favor Maya for beginner children. Explain when another instructor is a better choice."
              />
            </label>
            <button
              className="btn primary"
              disabled={busy || !memory.trim()}
              onClick={async () => {
                if (await act('saveMemory', [memory])) setMemory('')
              }}
            >
              Save for future runs
            </button>
          </section>
          <section className="card stack">
            <h2>Across-session memory</h2>
            {!state?.memories.length ? (
              <Empty>No saved preferences yet.</Empty>
            ) : (
              state.memories.map((m) => (
                <div className="agent-recommendation" key={m.id}>
                  <p>{m.text}</p>
                  <div className="row">
                    <span className="small muted">{new Date(m.created_at).toLocaleString()}</span>
                    <button
                      className="btn sm ghost"
                      disabled={busy}
                      onClick={() => act('deleteMemory', [m.id])}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      )}
      {tab === 'messages' && (
        <>
          <Alert kind="info">
            GroupMe posts go to everyone in the configured test group. Drafts exclude customer
            contact information. Review the exact text before sending.
          </Alert>
          <section className="card stack">
            <div className="card-head">
              <h2>Draft a team update</h2>
              <button className="btn" disabled={busy} onClick={() => act('draftSummaries')}>
                Prepare tomorrow’s summaries
              </button>
            </div>
            <label className="field">
              Message
              <textarea
                rows={3}
                maxLength={1000}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Team update for the private grading demo group…"
              />
            </label>
            <button
              className="btn"
              disabled={busy || !draft.trim()}
              onClick={async () => {
                if (await act('draftGroupMe', [draft])) setDraft('')
              }}
            >
              Save draft for review
            </button>
          </section>
          <div className="agent-message-grid">
            {state?.messages.map((m) => (
              <MessageCard
                key={m.id}
                message={m}
                busy={busy}
                enabled={!!state.integrations.groupme}
                act={act}
              />
            ))}
          </div>
        </>
      )}
      {tab === 'cases' && (
        <>
          <Alert kind="info">
            Each button adds synthetic data without deleting other cases, runs or memories.
            Preferred times shift to an eligible free slot when earlier rehearsals have filled the
            schedule. FareHarbor intake is simulated; Supabase, AI and the marine lookup are live.
          </Alert>
          <div className="agent-message-grid">
            {fixtures.map((c) => (
              <section className="card stack" key={c.id}>
                <div className="card-head">
                  <h2>
                    {c.id} · {c.title}
                  </h2>
                </div>
                <p>{c.feature}</p>
                <p className="small muted">
                  {c.size} student(s), age {c.age}, {c.skill}. {c.days} day(s) ahead at {c.time},
                  school time.
                </p>
                <p>{c.notes}</p>
                <button
                  className="btn"
                  disabled={busy}
                  onClick={async () => {
                    const data = await act('loadCase', [c.id])
                    if (data) {
                      const result = data.result as { value: { lessonId: string } }
                      setLessonId(result.value.lessonId)
                      setRunId('')
                      setPicks({})
                      if (c.id !== 'E1') setTab('staffing')
                    }
                  }}
                >
                  Load {c.id}
                </button>
              </section>
            ))}
          </div>
        </>
      )}
      {tab === 'activity' && (
        <section className="card stack">
          <h2>Agent run history</h2>
          <p className="muted">
            Review model choice, Skill evidence, context, and timing for each run. Open the same
            lesson with both models to compare.
          </p>
          {!state?.runs.length ? (
            <Empty>No runs yet.</Empty>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Lesson</th>
                    <th>Model</th>
                    <th>Time</th>
                    <th>Est. cost</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {state.runs.map((r) => (
                    <tr key={r.id}>
                      <td>
                        #
                        {db.lessons.find((l) => l.id === r.lesson_id)?.bookingNumber || r.lesson_id}
                      </td>
                      <td>{r.data.model.replace('claude-', '')}</td>
                      <td>{(r.data.elapsedMs / 1000).toFixed(1)}s</td>
                      <td>${r.data.estimatedCost.toFixed(5)}</td>
                      <td>{r.status}</td>
                      <td>
                        <button className="btn sm" onClick={() => openRun(r)}>
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
function MessageCard({
  message: m,
  busy,
  enabled,
  act,
}: {
  message: Message
  busy: boolean
  enabled: boolean
  act: (action: string, args?: unknown[]) => Promise<unknown>
}) {
  const [text, setText] = useState(m.text)
  return (
    <section className="card stack">
      <div className="card-head">
        <h2>{m.kind === 'summary' ? 'Next-day summary' : 'Team update'}</h2>
        <span className="badge">{m.status}</span>
      </div>
      {m.status === 'draft' ? (
        <label className="field">
          Review and edit
          <textarea
            rows={6}
            maxLength={1000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>
      ) : (
        <p className="message-body">{m.text}</p>
      )}
      {m.status === 'draft' && (
        <div className="row wrap">
          <button
            className="btn primary"
            disabled={busy || !enabled || !text.trim()}
            onClick={() => act('sendGroupMe', [m.id, text])}
          >
            <Send size={15} /> Approve & send to GroupMe
          </button>
          <button className="btn" disabled={busy} onClick={() => act('rejectMessage', [m.id])}>
            Reject
          </button>
        </div>
      )}
      {!enabled && m.status === 'draft' && (
        <p className="small muted">Delivery awaits GroupMe bot setup.</p>
      )}
      {m.provider_status && (
        <p className="small muted">
          Provider HTTP {m.provider_status}
          {m.sent_at ? ` · ${new Date(m.sent_at).toLocaleString()}` : ''}
        </p>
      )}
      {m.status === 'unknown' && (
        <Alert kind="warn">
          Delivery is uncertain. Check the GroupMe group before creating another draft.
        </Alert>
      )}
    </section>
  )
}
