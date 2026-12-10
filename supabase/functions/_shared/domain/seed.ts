// Demo data, generated relative to "now" so the prototype always opens on a live-looking week.
// Demo accounts all use the password "surf1234" (test values for this prototype only).
import type {
  Client,
  DB,
  Lesson,
  LessonType,
  Position,
  SkillLevel,
  User,
  WeeklyAvailability,
} from './types.ts'
import { LOCATIONS } from './types.ts'
import { checkFree, instructorsRequired } from './rules.ts'
import { DAY, HOUR, addDays, startOfDay } from './time.ts'

export const DEMO_PASSWORD = 'surf1234'

const R = (start: string, end: string) => ({ start, end })
const week = (off: number[], start = '07:00', end = '18:00'): WeeklyAvailability =>
  [0, 1, 2, 3, 4, 5, 6].map((d) => (off.includes(d) ? [] : [R(start, end)]))

function person(
  id: string,
  role: User['role'],
  name: string,
  phone: string,
  availability: WeeklyAvailability,
  prefs: Partial<User['preferences']> = {},
): User {
  return {
    id,
    role,
    name,
    email: `${name.split(' ')[0].toLowerCase()}@centralcoastsurf.test`,
    phone,
    password: DEMO_PASSWORD,
    active: true,
    availability,
    preferences: {
      ageGroups: ['Kids (6-12)', 'Teens (13-17)', 'Adults (18+)'],
      skillLevels: ['Beginner', 'Intermediate', 'Advanced'],
      maxLessonsPerDay: 3,
      ...prefs,
    },
    hasSetAvailability: role === 'instructor',
    failedLogins: 0,
    lockedUntil: null,
    emailBounces: false,
    createdAt: 0,
  }
}

const FIRST = [
  'Ava',
  'Liam',
  'Mia',
  'Ethan',
  'Chloe',
  'Lucas',
  'Zoe',
  'Owen',
  'Lily',
  'Caleb',
  'Harper',
  'Wyatt',
  'Nora',
  'Eli',
  'Ruby',
  'Jack',
  'Isla',
  'Leo',
  'Grace',
  'Finn',
  'Hazel',
  'Miles',
  'Stella',
  'Dylan',
]
const LAST = [
  'Nguyen',
  'Garcia',
  'Smith',
  'Okafor',
  'Kim',
  'Rossi',
  'Patel',
  'Johnson',
  'Lopez',
  'Fischer',
  'Brown',
  'Silva',
  'Murphy',
  'Hughes',
  'Ward',
  'Bennett',
]

let rng = 7
const rand = () => {
  rng = (rng * 16807) % 2147483647
  return rng / 2147483647
}
const pick = <T>(a: T[]) => a[Math.floor(rand() * a.length)]

function family(
  n: number,
  lastName?: string,
  kids = false,
  skill: SkillLevel = 'Beginner',
): Client[] {
  const last = lastName ?? pick(LAST)
  return Array.from({ length: n }, (_, i) => ({
    firstName: pick(FIRST),
    lastName: rand() < 0.75 ? last : pick(LAST),
    age: kids && i > 0 ? 7 + Math.floor(rand() * 9) : 19 + Math.floor(rand() * 35),
    skillLevel: skill,
  }))
}

interface Spec {
  day: number // offset from today
  hour: number
  type: LessonType
  clients: Client[]
  loc?: number
  notes?: string
  who?: string[] // preferred instructor ids
  state: 'accepted' | 'assigned' | 'unassigned' | 'available' | 'cancelled'
  pastNotes?: string
  booking?: string
}

export function seed(now: number): DB {
  rng = 7
  const today = startOfDay(now)
  const users: User[] = [
    person('owner', 'owner', 'Justin Hodges', '(805) 555-0100', week([])),
    person('kai', 'instructor', 'Kai Nakamura', '(805) 555-0111', week([2]), {
      maxLessonsPerDay: 3,
    }),
    person('maya', 'instructor', 'Maya Torres', '(805) 555-0112', week([1, 2]), {
      ageGroups: ['Kids (6-12)', 'Teens (13-17)'],
      maxLessonsPerDay: 2,
    }),
    person('jordan', 'instructor', 'Jordan Reyes', '(805) 555-0113', week([3]), {
      skillLevels: ['Intermediate', 'Advanced'],
    }),
    person('sofia', 'instructor', 'Sofia Alvarez', '(805) 555-0114', week([0, 4]), {
      maxLessonsPerDay: 2,
    }),
    person('liam', 'instructor', 'Liam Brooks', '(805) 555-0115', week([1], '08:00', '14:00')),
    person(
      'noah',
      'instructor',
      'Noah Patel',
      '(805) 555-0116',
      [
        [R('07:00', '12:00')],
        [],
        [R('12:00', '18:00')],
        [R('12:00', '18:00')],
        [],
        [R('07:00', '18:00')],
        [R('07:00', '18:00')],
      ],
      { ageGroups: ['Adults (18+)'] },
    ),
    person('ella', 'instructor', 'Ella Chen', '(805) 555-0117', week([5])),
    person('marcus', 'instructor', 'Marcus Webb', '(805) 555-0118', week([0, 6]), {
      maxLessonsPerDay: 4,
    }),
  ]
  users.forEach((u) => (u.createdAt = now - 60 * DAY))

  const db: DB = {
    schema: 3,
    users,
    lessons: [],
    callOuts: [],
    emails: [],
    tokens: [],
    settings: { alertWindowHours: 12 },
    demo: {
      clockOffset: 0,
      schedulerPaused: false,
      fareHarborApiDown: false,
      lastSchedulerRun: now,
    },
    seq: 1000,
  }

  // A lesson starting a bit over 24h from now, so its acceptance deadline is a few hours away.

  // Find a whole-hour slot between 8:00 and 16:00 starting between minH and maxH hours from now.
  const slot = (minH: number, maxH: number): { day: number; hour: number } => {
    for (let d = 0; d < 3; d++)
      for (let h = 8; h <= 16; h++) {
        const t = addDays(today, d) + h * HOUR
        if (t - now >= minH * HOUR && t - now <= maxH * HOUR) return { day: d, hour: h }
      }
    return { day: 1, hour: 9 }
  }
  const todayAccepted = slot(1, 20)
  const lateSlot = slot(3, 22)
  const soon = slot(26, 44) // acceptance deadline a few hours away

  const regulars = { first: 'Ava', last: 'Martinez' }
  const specs: Spec[] = [
    // ── Past lessons (history, notes, repeat clients) ──
    {
      day: -20,
      hour: 9,
      type: 'Private (1-on-1)',
      clients: [
        { firstName: regulars.first, lastName: regulars.last, age: 11, skillLevel: 'Beginner' },
      ],
      who: ['kai'],
      state: 'accepted',
      pastNotes: 'Popped up on her own by the end! Work on paddling position next time.',
    },
    {
      day: -18,
      hour: 10,
      type: 'Group Lesson',
      clients: family(4, undefined, true),
      who: ['maya'],
      state: 'accepted',
      pastNotes: 'Great group, small waves. One kid nervous at first, fine after 20 min.',
    },
    {
      day: -17,
      hour: 13,
      type: 'Private Group',
      clients: family(7),
      who: ['jordan', 'ella'],
      state: 'accepted',
      pastNotes: 'Seven adults – split into two groups of 3 and 4.',
    },
    {
      day: -15,
      hour: 9,
      type: 'Kayak Tour',
      clients: family(3),
      loc: 4,
      who: ['marcus'],
      state: 'accepted',
      pastNotes: 'Saw sea otters by the pier. Calm water.',
    },
    {
      day: -13,
      hour: 11,
      type: 'Private (2-person)',
      clients: family(2),
      who: ['sofia'],
      state: 'accepted',
      pastNotes: 'Both stood up. Recommend intermediate lesson next.',
    },
    {
      day: -12,
      hour: 9,
      type: 'Private (1-on-1)',
      clients: [
        { firstName: regulars.first, lastName: regulars.last, age: 11, skillLevel: 'Beginner' },
      ],
      who: ['kai'],
      state: 'accepted',
      pastNotes: 'Second lesson with Ava. Riding whitewater consistently – ready for green waves.',
    },
    {
      day: -10,
      hour: 14,
      type: 'Group Lesson',
      clients: family(5),
      who: ['liam', 'ella'],
      state: 'cancelled',
    },
    {
      day: -8,
      hour: 10,
      type: 'Group Lesson',
      clients: family(3, undefined, true),
      who: ['ella'],
      state: 'accepted',
      pastNotes: 'Safety: rip current near the south end – kept the group by the ramp.',
    },
    {
      day: -6,
      hour: 8,
      type: 'Private (1-on-1)',
      clients: [{ firstName: 'Owen', lastName: 'Fischer', age: 34, skillLevel: 'Intermediate' }],
      who: ['jordan'],
      state: 'accepted',
      pastNotes: 'Worked on bottom turns.',
    },
    {
      day: -4,
      hour: 12,
      type: 'Private Group',
      clients: family(4),
      who: ['marcus'],
      state: 'accepted',
    },
    {
      day: -2,
      hour: 10,
      type: 'Group Lesson',
      clients: family(5, undefined, true),
      who: ['maya'],
      state: 'accepted',
      pastNotes: 'Birthday party group. Lots of fun.',
    },
    {
      day: -1,
      hour: 9,
      type: 'Kayak Tour',
      clients: family(2),
      loc: 4,
      who: ['sofia'],
      state: 'accepted',
    },

    // ── Today and upcoming ──
    {
      ...todayAccepted,
      type: 'Group Lesson',
      clients: family(3),
      who: ['ella'],
      state: 'accepted',
    },
    {
      ...lateSlot,
      type: 'Private (2-person)',
      clients: family(2),
      state: 'available',
      notes: 'Late booking – made less than 24 hours ahead.',
    },
    {
      ...soon,
      type: 'Private Group',
      clients: family(4),
      who: ['liam'],
      state: 'assigned',
      notes: 'Celebrating an anniversary.',
    },
    {
      ...soon,
      type: 'Group Lesson',
      clients: family(3, undefined, true),
      who: ['maya'],
      state: 'accepted',
    },
    {
      day: 2,
      hour: 9,
      type: 'Group Lesson',
      clients: family(7, undefined, true),
      state: 'unassigned',
      notes: 'Two families booked together. Kids are strong swimmers.',
    },
    {
      day: 2,
      hour: 11,
      type: 'Private (1-on-1)',
      clients: [
        { firstName: regulars.first, lastName: regulars.last, age: 11, skillLevel: 'Intermediate' },
      ],
      state: 'unassigned',
      notes: "Ava's third lesson – mom asked for the same instructor as last time.",
    },
    {
      day: 2,
      hour: 14,
      type: 'Kayak Tour',
      clients: family(4),
      loc: 4,
      who: ['marcus'],
      state: 'assigned',
    },
    {
      day: 3,
      hour: 9,
      type: 'Private (2-person)',
      clients: family(2, undefined, false, 'Intermediate'),
      who: ['jordan'],
      state: 'accepted',
    },
    { day: 3, hour: 13, type: 'Group Lesson', clients: family(5), who: ['kai'], state: 'accepted' },
    {
      day: 3,
      hour: 10,
      type: 'Private Group',
      clients: family(6),
      who: ['kai', 'sofia'],
      state: 'assigned',
      notes: 'Corporate team outing.',
    },
    {
      day: 4,
      hour: 10,
      type: 'Group Lesson',
      clients: family(4, undefined, true),
      state: 'unassigned',
    },
    {
      day: 4,
      hour: 12,
      type: 'Private (1-on-1)',
      clients: [{ firstName: 'Owen', lastName: 'Fischer', age: 34, skillLevel: 'Intermediate' }],
      state: 'unassigned',
      notes: 'Returning client.',
    },
    { day: 5, hour: 9, type: 'Group Lesson', clients: family(5), who: ['ella'], state: 'assigned' },
    { day: 5, hour: 9, type: 'Private Group', clients: family(3), who: ['kai'], state: 'accepted' },
    { day: 5, hour: 15, type: 'Kayak Tour', clients: family(2), loc: 4, state: 'cancelled' },
    { day: 6, hour: 11, type: 'Private (2-person)', clients: family(2), state: 'unassigned' },
    {
      day: 7,
      hour: 10,
      type: 'Group Lesson',
      clients: family(9, undefined, true),
      state: 'unassigned',
      notes: 'Summer camp preview group.',
    },
    {
      day: 8,
      hour: 9,
      type: 'Private (1-on-1)',
      clients: family(1),
      who: ['noah'],
      state: 'assigned',
    },
    { day: 9, hour: 13, type: 'Group Lesson', clients: family(4), state: 'unassigned' },
  ]

  let booking = 418200
  for (const s of specs) {
    const start = addDays(today, s.day) + s.hour * HOUR
    const end = start + 2 * HOUR
    const size = s.clients.length
    const lesson: Lesson = {
      id: `l${(booking - 418000).toString(36)}`,
      bookingNumber: String(booking++),
      start,
      end,
      type: s.type,
      location: LOCATIONS[s.loc ?? (s.type === 'Kayak Tour' ? 4 : Math.floor(rand() * 3))],
      clients: s.clients,
      contact: {
        name: `${s.clients[0].firstName} ${s.clients[0].lastName}`,
        phone: `(805) 555-${String(1000 + Math.floor(rand() * 8999))}`,
        email: `${s.clients[0].firstName.toLowerCase()}.${s.clients[0].lastName.toLowerCase()}@example.com`,
      },
      customerNotes: s.notes ?? '',
      groupSize: size,
      positions: [],
      missingFields: [],
      cancelled: null,
      changes: [],
      releases: [],
      notes: [],
      actualStudents: null,
      ownerAlertedAt: null,
      noFreeInstructors: false,
      fareHarborNotUpdated: false,
      source: 'Seed data',
      importedAt: start - 7 * DAY,
      version: 1,
    }
    const need = instructorsRequired(size)
    const pool = [
      ...(s.who ?? []),
      ...users.filter((u) => u.role === 'instructor').map((u) => u.id),
    ]
    for (let i = 0; i < need; i++) {
      const p: Position = {
        id: `${lesson.id}p${i}`,
        instructorId: null,
        state: 'unassigned',
        deadline: null,
        assignedAt: null,
        acceptedAt: null,
        notificationFailed: false,
      }
      lesson.positions.push(p)
      if (
        s.state === 'unassigned' ||
        s.state === 'available' ||
        (s.state === 'cancelled' && s.day >= 0)
      ) {
        p.state = s.state === 'available' ? 'available' : 'unassigned'
        continue
      }
      if (!s.who) continue
      // Use the preferred instructor if free, otherwise the first free one.
      const chosen = pool.find((id) => {
        const u = users.find((x) => x.id === id)!
        return (
          !lesson.positions.some((x) => x.instructorId === id) &&
          (s.day < 0 || checkFree(db, u, start, end, lesson.id).ok)
        )
      })
      if (!chosen) continue
      p.instructorId = chosen
      const deadline = start - 24 * HOUR
      if (s.state === 'assigned' && deadline > now) {
        p.state = 'assigned'
        p.deadline = deadline
        p.assignedAt = now - 2 * DAY
      } else {
        p.state = 'accepted'
        p.assignedAt = start - 5 * DAY
        p.acceptedAt = start - 4 * DAY
      }
    }
    if (s.state === 'cancelled') {
      lesson.cancelled = {
        at: start - 2 * DAY,
        reason: s.day < 0 ? 'Weather – high surf advisory' : 'Client request',
        by: 'Justin Hodges',
      }
      if (s.day >= 0)
        lesson.positions.forEach((p) => ((p.state = 'unassigned'), (p.instructorId = null)))
    }
    if (s.pastNotes && lesson.positions[0]?.instructorId) {
      lesson.notes.push({
        id: `${lesson.id}n`,
        authorId: lesson.positions[0].instructorId,
        text: s.pastNotes,
        actualStudents: size,
        at: end + HOUR,
        editedAt: null,
      })
      lesson.actualStudents = size
    }
    db.lessons.push(lesson)
  }

  // A booking FareHarbor sent with missing details.
  db.lessons.push({
    ...db.lessons[db.lessons.length - 1],
    id: 'lreview',
    bookingNumber: String(booking++),
    start: addDays(today, 6) + 14 * HOUR,
    end: addDays(today, 6) + 16 * HOUR,
    type: 'Group Lesson',
    location: '',
    clients: [],
    contact: null,
    customerNotes: '',
    groupSize: 3,
    positions: [
      {
        id: 'lreviewp0',
        instructorId: null,
        state: 'unassigned',
        deadline: null,
        assignedAt: null,
        acceptedAt: null,
        notificationFailed: false,
      },
    ],
    missingFields: ['Meeting location', 'Client names'],
    notes: [],
    changes: [],
  })

  return db
}
