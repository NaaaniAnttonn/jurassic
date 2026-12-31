import { useSpace } from '../../context/SpaceContext'
import { addDays, fmtDayLong, fmtWeekday, sameDay, startOfDay, startOfMonth, startOfWeek } from './dates'
import { hourLabel, lastDay, onDay } from './layout'
import { eventColor, tint, whoLabel } from './colors'
import type { CalEvent, Occurrence } from './types'

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']
const MAX_MARKS = 3

type Props = {
  /** Jour choisi : son mois est affiché, son détail aussi */
  selected: Date
  occurrences: Occurrence[]
  onSelect: (day: Date) => void
  onOpen: (e: CalEvent) => void
}

/** Mois compact (un trait de couleur par événement), et le détail du jour choisi dessous */
export default function MonthView({ selected, occurrences, onSelect, onOpen }: Props) {
  const { me, partner } = useSpace()
  const today = startOfDay(new Date())
  const month = selected.getMonth()

  // 4 à 6 semaines selon le mois
  const gridStart = startOfWeek(startOfMonth(selected))
  const nextMonth = new Date(selected.getFullYear(), month + 1, 1)
  const weeks = Math.ceil(Math.round((nextMonth.getTime() - gridStart.getTime()) / 86_400_000) / 7)
  const items = onDay(occurrences, selected)

  return (
    <>
      <div className="ag-mhead" aria-hidden="true">
        {WEEKDAYS.map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <div className="ag-mgrid">
        {Array.from({ length: weeks * 7 }, (_, i) => {
          const day = addDays(gridStart, i)
          const list = onDay(occurrences, day)
          const cls = [
            'ag-mcell',
            day.getMonth() !== month && 'is-out',
            sameDay(day, today) && 'is-today',
            sameDay(day, selected) && 'is-selected',
          ].filter(Boolean).join(' ')
          return (
            <button
              key={i}
              className={cls}
              onClick={() => onSelect(day)}
              aria-pressed={sameDay(day, selected)}
              aria-label={`${fmtDayLong(day)}, ${list.length ? `${list.length} événement${list.length > 1 ? 's' : ''}` : 'rien de prévu'}`}
            >
              <span className="ag-mnum">{day.getDate()}</span>
              {list.slice(0, MAX_MARKS).map((o) => (
                <span key={`${o.event.id}-${o.start.getTime()}`} className="ag-mark tint-mark" style={tint(eventColor(o.event, me, partner))} />
              ))}
            </button>
          )
        })}
      </div>

      <section className="ag-panel" aria-live="polite">
        <h2>{fmtDayLong(selected)}</h2>
        {items.length === 0 ? (
          <p className="ag-nothing">Rien de prévu.</p>
        ) : (
          <ul>
            {items.map((o) => {
              const ev = o.event
              const last = lastDay(o)
              const until = last > startOfDay(selected) ? `Jusqu’au ${fmtWeekday(last).toLowerCase()}. ${last.getDate()}` : null
              const meta = [until, ev.external?.calendarName, ev.location].filter(Boolean).join(' · ')
              return (
                <li key={`${ev.id}-${o.start.getTime()}`}>
                  <button className="ag-row" onClick={() => onOpen(ev)}>
                    <span className="ag-row-hour">{hourLabel(o, selected)}</span>
                    <span className="ag-row-dot tint-mark" style={tint(eventColor(ev, me, partner))} />
                    <span className="ag-row-main">
                      <span className="ag-event-title">{ev.title}</span>
                      {meta && <span className="ag-row-meta">{meta}</span>}
                    </span>
                    <span className="ag-row-who">{whoLabel(ev, me, partner)}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
