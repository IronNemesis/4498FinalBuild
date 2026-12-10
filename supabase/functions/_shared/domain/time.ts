export const MIN = 60_000
export const HOUR = 60 * MIN
export const DAY = 24 * HOUR
export const SCHOOL_TIME_ZONE = 'America/Los_Angeles'
const partsFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SCHOOL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
function parts(ts: number) {
  return Object.fromEntries(
    partsFormatter
      .formatToParts(ts)
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)]),
  )
}
export function dayKey(ts: number): string {
  const p = parts(ts)
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
}
export function hmToMin(hm: string) {
  const [h, m] = hm.split(':').map(Number)
  return h * 60 + m
}
export function combine(key: string, hm: string) {
  const [y, m, d] = key.split('-').map(Number),
    [h, min] = hm.split(':').map(Number)
  const wanted = Date.UTC(y, m - 1, d, h, min)
  let guess = wanted
  for (let i = 0; i < 3; i++) {
    const p = parts(guess)
    const actual = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute)
    guess += wanted - actual
  }
  return guess
}
export function fromDayKey(key: string) {
  return combine(key, '00:00')
}
export function startOfDay(ts: number) {
  return fromDayKey(dayKey(ts))
}
export function minOfDay(ts: number) {
  const p = parts(ts)
  return p.hour * 60 + p.minute
}
export function toHM(ts: number) {
  const p = parts(ts)
  return `${String(p.hour).padStart(2, '0')}:${String(p.minute).padStart(2, '0')}`
}
export function dayOfWeek(ts: number) {
  return new Date(dayKey(ts) + 'T12:00:00Z').getUTCDay()
}
export function addDays(ts: number, n: number) {
  const p = parts(ts),
    d = new Date(Date.UTC(p.year, p.month - 1, p.day + n))
  return combine(d.toISOString().slice(0, 10), toHM(ts))
}
export function startOfWeek(ts: number) {
  return startOfDay(addDays(ts, -((dayOfWeek(ts) + 6) % 7)))
}
export function startOfMonth(ts: number) {
  return fromDayKey(dayKey(ts).slice(0, 8) + '01')
}

const fTime = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
})
const fDate = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  weekday: 'short',
  month: 'short',
  day: 'numeric',
})
const fDateLong = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})
const fMonth = new Intl.DateTimeFormat('en-US', {
  timeZone: SCHOOL_TIME_ZONE,
  month: 'long',
  year: 'numeric',
})

export const fmtTime = (ts: number) => fTime.format(ts)
export const fmtDate = (ts: number) => fDate.format(ts)
export const fmtDateLong = (ts: number) => fDateLong.format(ts)
export const fmtMonth = (ts: number) => fMonth.format(ts)
export const fmtDateTime = (ts: number) => `${fDate.format(ts)}, ${fTime.format(ts)}`
export const fmtRange = (a: number, b: number) => `${fTime.format(a)} – ${fTime.format(b)}`

/** "3h 20m", "2d 4h", "45m" */
export function fmtDuration(ms: number): string {
  const neg = ms < 0
  let m = Math.round(Math.abs(ms) / MIN)
  const d = Math.floor(m / 1440)
  m -= d * 1440
  const h = Math.floor(m / 60)
  m -= h * 60
  let s: string
  if (d > 0) s = `${d}d ${h}h`
  else if (h > 0) s = `${h}h ${m}m`
  else s = `${m}m`
  return neg ? `-${s}` : s
}

export const DAY_NAMES = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
