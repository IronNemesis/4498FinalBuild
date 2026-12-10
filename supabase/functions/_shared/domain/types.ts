// Data model for the Central Coast Surf School Scheduling System prototype.
// Times are stored as epoch milliseconds in the (simulated) local time zone.

export type Role = 'owner' | 'instructor'

export type LessonType =
  'Group Lesson' | 'Private Group' | 'Private (2-person)' | 'Private (1-on-1)' | 'Kayak Tour'

export const LESSON_TYPES: LessonType[] = [
  'Group Lesson',
  'Private Group',
  'Private (2-person)',
  'Private (1-on-1)',
  'Kayak Tour',
]

export type SkillLevel = 'Beginner' | 'Intermediate' | 'Advanced'
export const SKILL_LEVELS: SkillLevel[] = ['Beginner', 'Intermediate', 'Advanced']

export type AgeGroup = 'Kids (6-12)' | 'Teens (13-17)' | 'Adults (18+)'
export const AGE_GROUPS: AgeGroup[] = ['Kids (6-12)', 'Teens (13-17)', 'Adults (18+)']

export const LOCATIONS = [
  'Grover Beach – Grand Ave ramp',
  'Pismo Beach – Pier (south side)',
  'Avila Beach – Front St',
  'Oceano Dunes – Pier Ave',
  'Port San Luis – Harford Pier (kayaks)',
]

export type LessonStatus =
  'Unassigned' | 'Assigned' | 'Accepted' | 'Available' | 'Completed' | 'Cancelled' | 'Needs review'

/** One instructor slot on a lesson. Lessons need one position per 5 students. */
export type PositionState = 'unassigned' | 'available' | 'assigned' | 'accepted'

export interface TimeRange {
  start: string // "HH:MM"
  end: string
}

/** Index 0 = Sunday … 6 = Saturday */
export type WeeklyAvailability = TimeRange[][]

export interface Preferences {
  ageGroups: AgeGroup[]
  skillLevels: SkillLevel[]
  maxLessonsPerDay: number
}

export interface User {
  id: string
  role: Role
  name: string
  email: string
  phone: string
  /** Prototype only: stored in the browser in plain text. */
  password: string | null
  active: boolean
  availability: WeeklyAvailability
  preferences: Preferences
  hasSetAvailability: boolean
  failedLogins: number
  lockedUntil: number | null
  /** Demo switch: emails to this person "bounce". */
  emailBounces: boolean
  createdAt: number
}

export interface Client {
  firstName: string
  lastName: string
  age: number | null
  skillLevel: SkillLevel | null
}

export interface Position {
  id: string
  instructorId: string | null
  state: PositionState
  deadline: number | null
  assignedAt: number | null
  acceptedAt: number | null
  notificationFailed: boolean
}

export interface LessonNote {
  id: string
  authorId: string
  text: string
  actualStudents: number | null
  at: number
  editedAt: number | null
}

export interface ChangeEntry {
  at: number
  by: string
  field: string
  old: string
  new: string
}

export interface ReleaseRecord {
  instructorId: string
  at: number
  reason:
    | 'Group size reduced'
    | 'Instructor declined'
    | 'Not accepted in time'
    | 'Call-out'
    | 'Schedule conflict after booking change'
    | 'Removed by owner'
}

export interface BookingComponent {
  bookingNumber: string
  date: string
  startTime: string
  durationMin: number
  type: LessonType | ''
  location: string
  groupSize: number
  clients: Client[]
  contact: { name: string; phone: string; email: string }
  customerNotes: string
}

export interface Lesson {
  components?: BookingComponent[]
  id: string
  bookingNumber: string
  start: number
  end: number
  type: LessonType
  location: string
  clients: Client[]
  contact: { name: string; phone: string; email: string } | null
  customerNotes: string
  groupSize: number
  positions: Position[]
  /** Booking fields FareHarbor did not provide (status "Needs review"). */
  missingFields: string[]
  cancelled: { at: number; reason: string; by: string } | null
  changes: ChangeEntry[]
  releases: ReleaseRecord[]
  notes: LessonNote[]
  actualStudents: number | null
  ownerAlertedAt: number | null
  noFreeInstructors: boolean
  fareHarborNotUpdated: boolean
  source: 'FareHarbor API' | 'Booking email' | 'Seed data'
  importedAt: number
  /** Bumped on every change so stale screens can detect concurrent edits. */
  version: number
}

export interface CallOut {
  id: string
  instructorId: string
  dates: string[] // YYYY-MM-DD
  recordedAt: number
  recordedBy: string
  lessonIds: string[]
  resolvedAt: number | null
}

export interface Email {
  id: string
  to: string
  toName: string
  subject: string
  body: string
  at: number
  delivered: boolean
  link?: { label: string; path: string }
  lessonId?: string
}

export interface Token {
  token: string
  userId: string
  kind: 'invite' | 'reset'
  expiresAt: number
  used: boolean
}

export interface Settings {
  /** Owner is alerted when a lesson without an instructor starts within this many hours. */
  alertWindowHours: number
}

export interface Demo {
  clockOffset: number
  schedulerPaused: boolean
  fareHarborApiDown: boolean
  lastSchedulerRun: number
}

export interface DB {
  schema: 3
  users: User[]
  lessons: Lesson[]
  callOuts: CallOut[]
  emails: Email[]
  tokens: Token[]
  settings: Settings
  demo: Demo
  seq: number
}

/** One position change that can be reverted: what it was before, and what it was set to. */
export interface UndoStep {
  lessonId: string
  positionId: string
  before: Position
  after: Pick<Position, 'instructorId' | 'state'>
}
export interface Undo {
  kind: 'assign' | 'accept' | 'claim'
  by: string
  steps: UndoStep[]
}

export type Result<T = undefined> =
  | { ok: true; value: T; message?: string; undo?: Undo }
  | {
      ok: false
      error: string
      code?: string
      details?: string[]
      conflict?: Lesson
      userId?: string
    }
