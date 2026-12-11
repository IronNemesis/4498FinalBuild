export type Recommendation = {
  positionId: string
  instructorId: string
  reason: string
  tradeoff: string
}
export type Proposal = {
  recommendations: Recommendation[]
  summary: string
  memoryUsed: string[]
  needsReview: boolean
  question: string | null
}
export type RunData = {
  lessonId: string
  lessonVersion: number
  candidateFacts?: {
    id: string
    name: string
    dailyCount: number
    last30Days: number
    mismatches: string[]
  }[]
  instructions: string
  turns: { role: string; text: string }[]
  proposal: Proposal
  model: string
  effort?: string
  inputTokens: number
  outputTokens: number
  elapsedMs: number
  marine?: import('./marine.ts').MarineContext
  estimatedCost: number
  skillHash: string
  skillLoaded: boolean
  memories: { id: string; text: string }[]
}
export type AgentRun = {
  id: string
  lesson_id: string
  status: string
  data: RunData
  created_at: string
}
export type Memory = { id: string; text: string; created_at: string }
export type Message = {
  id: string
  kind: string
  text: string
  status: string
  provider_status: number | null
  created_at: string
  sent_at: string | null
}
export type AgentState = {
  runs: AgentRun[]
  memories: Memory[]
  messages: Message[]
  integrations: { groupme: boolean; ai: boolean }
  models: string[]
}
