import { signIn } from './live-client.mjs'
const call = await signIn()
const d = new Date()
d.setDate(d.getDate() + 3)
const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(d)
const created = await call('importBooking', [
  {
    bookingNumber: 'AI-SMOKE-' + Date.now(),
    date,
    startTime: '09:00',
    durationMin: 120,
    type: 'Private (1-on-1)',
    location: 'Pismo Beach – Pier (south side)',
    groupSize: 1,
    clients: [{ firstName: 'Demo', lastName: 'Learner', age: 11, skillLevel: 'Beginner' }],
    contact: { name: 'Demo Parent', email: 'demo@example.com', phone: '' },
    customerNotes: 'Synthetic grading case.',
  },
])
if (!created.result.ok) throw new Error(created.result.error)
const lesson = created.db.lessons.find((l) => l.id === created.result.value.lessonId)
const result = await call('recommend', [
  lesson.id,
  'Prioritize student fit and explain the tradeoff.',
  'claude-haiku-5-5',
])
console.log(
  JSON.stringify(
    {
      lesson: lesson.bookingNumber,
      run: result.result.id,
      proposal: result.result.data.proposal,
      marine: result.result.data.marine,
      seconds: result.result.data.elapsedMs / 1000,
      estimatedCost: result.result.data.estimatedCost,
      skillLoaded: result.result.data.skillLoaded,
    },
    null,
    2,
  ),
)
