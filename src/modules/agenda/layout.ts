import { addDays, fmtShort, fmtTime, fmtWeekday, sameDay, startOfDay } from './dates'
import type { Occurrence } from './types'

/** Dernier jour touché (un événement qui finit à minuit pile ne déborde pas sur le lendemain) */
export function lastDay(o: Occurrence) {
  return startOfDay(o.end > o.start ? new Date(o.end.getTime() - 1) : o.start)
}

/** Occurrences d'un jour : celles qui durent d'abord, puis par heure */
export function onDay(occurrences: Occurrence[], day: Date) {
  const d = startOfDay(day)
  const whole = (o: Occurrence) => o.event.all_day || o.start < d
  return occurrences
    .filter((o) => startOfDay(o.start) <= d && lastDay(o) >= d)
    .sort((a, b) => Number(whole(b)) - Number(whole(a)) || a.start.getTime() - b.start.getTime())
}

/** Heure affichée pour ce jour : « 19:30 », « Jour », « → 11:00 » */
export function hourLabel(o: Occurrence, day: Date) {
  if (o.event.all_day) return 'Jour'
  if (sameDay(o.start, day)) return fmtTime(o.start)
  return sameDay(lastDay(o), day) ? `→ ${fmtTime(o.end)}` : 'Jour'
}

/** Version détaillée : « 08:30 – 19:00 », « Toute la journée », « Jusqu’à Dim 13 déc. » */
export function spanLabel(o: Occurrence, day: Date) {
  const last = lastDay(o)
  if (sameDay(o.start, last)) return o.event.all_day ? 'Toute la journée' : `${fmtTime(o.start)} – ${fmtTime(o.end)}`
  if (sameDay(last, day)) return o.event.all_day ? 'Dernier jour' : `Jusqu’à ${fmtTime(o.end)}`
  const from = !o.event.all_day && sameDay(o.start, day) ? `Dès ${fmtTime(o.start)}, jusqu’au` : 'Jusqu’au'
  return `${from} ${fmtWeekday(last).toLowerCase()}. ${fmtShort(last)}`
}

/** Personne n'a rien entre 18 h et 23 h ce jour-là */
export function eveningFree(occurrences: Occurrence[], day: Date) {
  const from = startOfDay(day)
  from.setHours(18)
  const to = startOfDay(day)
  to.setHours(23)
  return !occurrences.some((o) =>
    o.event.all_day ? startOfDay(o.start) <= to && lastDay(o) >= startOfDay(day) : o.start < to && o.end > from,
  )
}

export const weekDays = (weekStart: Date) => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i))
