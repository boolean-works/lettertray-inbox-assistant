import { HOLIDAYS } from "@/content/holidays"

/**
 * Business time in Brisbane. Queensland doesn't use daylight saving, so local time is always UTC+10 and the arithmetic
 * needs no time-zone database. Business hours are Monday to Friday, 8:30 am to 5:00 pm, except Queensland public
 * holidays (and the Brisbane show holiday) listed in content/holidays.ts.
 */
export const OFFSET_MS = 10 * 60 * 60 * 1000
export const OPEN_MIN = 8 * 60 + 30
export const CLOSE_MIN = 17 * 60
const DAY = 24 * 60 * 60 * 1000
const MIN = 60 * 1000

const holidaySet = new Set(HOLIDAYS.map((h) => h.date))

export interface Local {
  date: string // YYYY-MM-DD
  weekday: number // 0 = Sunday
  minutes: number // minutes since local midnight
}

export function local(ms: number): Local {
  const d = new Date(ms + OFFSET_MS)
  return { date: d.toISOString().slice(0, 10), weekday: d.getUTCDay(), minutes: d.getUTCHours() * 60 + d.getUTCMinutes() + d.getUTCSeconds() / 60 }
}

/** UTC ms for a local date at a number of minutes after midnight. */
export function atLocal(date: string, minutes: number): number {
  return Date.parse(`${date}T00:00:00Z`) - OFFSET_MS + minutes * MIN
}

export function isWorkingDay(date: string): boolean {
  const wd = new Date(`${date}T00:00:00Z`).getUTCDay()
  return wd !== 0 && wd !== 6 && !holidaySet.has(date)
}

export function holidayName(date: string): string | null {
  return HOLIDAYS.find((h) => h.date === date)?.name ?? null
}

export function isBusinessTime(ms: number): boolean {
  const l = local(ms)
  return isWorkingDay(l.date) && l.minutes >= OPEN_MIN && l.minutes < CLOSE_MIN
}

function nextDate(date: string): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + DAY).toISOString().slice(0, 10)
}

/** The next moment business hours are open, from `ms` (itself if already open). */
export function nextOpen(ms: number): number {
  let l = local(ms)
  if (isWorkingDay(l.date) && l.minutes < CLOSE_MIN) return l.minutes < OPEN_MIN ? atLocal(l.date, OPEN_MIN) : ms
  let date = nextDate(l.date)
  for (let i = 0; i < 30 && !isWorkingDay(date); i++) date = nextDate(date)
  l = local(atLocal(date, OPEN_MIN))
  return atLocal(l.date, OPEN_MIN)
}

/** `minutes` of business time after `start`. */
export function addBusinessMinutes(start: number, minutes: number): number {
  let t = nextOpen(start)
  let left = minutes
  for (let guard = 0; guard < 400; guard++) {
    const l = local(t)
    const close = atLocal(l.date, CLOSE_MIN)
    const room = (close - t) / MIN
    if (left <= room) return t + left * MIN
    left -= room
    t = nextOpen(close)
  }
  throw new Error("business time overflow")
}

/** Business minutes from `a` to `b` (negative if b is before a). */
export function businessMinutesBetween(a: number, b: number): number {
  if (b < a) return -businessMinutesBetween(b, a)
  let total = 0
  let t = nextOpen(a)
  for (let guard = 0; guard < 400 && t < b; guard++) {
    const close = atLocal(local(t).date, CLOSE_MIN)
    total += (Math.min(close, b) - t) / MIN
    t = nextOpen(close)
  }
  return Math.round(total)
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

/** "9:41 am" in Brisbane time. */
export function clock(ms: number): string {
  const { minutes } = local(ms)
  const h = Math.floor(minutes / 60)
  const m = Math.floor(minutes % 60)
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`
}

/** "Tue 9 Feb" in Brisbane time. */
export function day(ms: number): string {
  const l = local(ms)
  const d = new Date(`${l.date}T00:00:00Z`)
  return `${WEEKDAYS[l.weekday]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
}

/** "9:41 am", "Mon 4:15 pm" or "Fri 5 Feb, 4:15 pm" relative to `now`. */
export function when(ms: number, now: number): string {
  const a = local(ms)
  const b = local(now)
  if (a.date === b.date) return clock(ms)
  const days = Math.round((Date.parse(`${b.date}T00:00:00Z`) - Date.parse(`${a.date}T00:00:00Z`)) / DAY)
  if (days > 0 && days < 6) return `${WEEKDAYS[a.weekday]} ${clock(ms)}`
  if (days === -1) return `tomorrow ${clock(ms)}`
  return `${day(ms)}, ${clock(ms)}`
}

/** "2h 05m", "12m", "3 days" */
export function span(minutes: number): string {
  const m = Math.abs(Math.round(minutes))
  if (m < 60) return `${m}m`
  if (m < 60 * 48) return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`
  return `${Math.round(m / 60 / 24)} days`
}
