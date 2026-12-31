import { useSpace } from '../../context/SpaceContext'
import { DAY_MS, addDays, fmtDayLong, fmtMonthYear, fmtWeekday, sameDay, startOfDay, startOfWeek } from './dates'
import { onDay, weekDays } from './layout'
import { eventColor, tint } from './colors'
import EventCard from './EventCard'
import type { CalEvent, Occurrence } from './types'

type Props = {
  /** Premier jour du fil */
  from: Date
  /** Nombre de jours chargés */
  days: number
  occurrences: Occurrence[]
  onSelect: (day: Date) => void
  onOpen: (e: CalEvent) => void
  onMore: () => void
}

/** La semaine en haut, puis tout ce qui arrive à partir du jour choisi */
export default function FeedView({ from, days, occurrences, onSelect, onOpen, onMore }: Props) {
  const { me, partner } = useSpace()
  const today = startOfDay(new Date())

  // Un événement de plusieurs jours n'apparaît qu'une fois : à son début, ou en tête du fil s'il est en cours
  const feed = Array.from({ length: days }, (_, i) => addDays(from, i))
    .map((day, i) => ({ day, items: onDay(occurrences, day).filter((o) => i === 0 || startOfDay(o.start).getTime() === day.getTime()) }))
    .filter((d, i) => i === 0 || d.items.length > 0)

  return (
    <>
      <div className="ag-strip">
        {weekDays(startOfWeek(from)).map((day) => {
          const list = onDay(occurrences, day)
          const cls = ['ag-sday', sameDay(day, from) && 'is-selected', sameDay(day, today) && 'is-today'].filter(Boolean).join(' ')
          return (
            <button key={day.getTime()} className={cls} onClick={() => onSelect(day)} aria-pressed={sameDay(day, from)} aria-label={fmtDayLong(day)}>
              <span className="ag-sday-name">{fmtWeekday(day)[0]}</span>
              <span className="ag-sday-num">{day.getDate()}</span>
              <span className="ag-sday-dots">
                {list.slice(0, 3).map((o) => (
                  <i key={`${o.event.id}-${o.start.getTime()}`} className="tint-mark" style={tint(eventColor(o.event, me, partner))} />
                ))}
              </span>
            </button>
          )
        })}
      </div>

      <div className="ag-feed">
        {feed.map(({ day, items }, i) => {
          const newMonth = i > 0 && day.getMonth() !== feed[i - 1].day.getMonth()
          const isToday = sameDay(day, today)
          return (
            <div key={day.getTime()}>
              {newMonth && <h2 className="ag-feed-month">{fmtMonthYear(day)}</h2>}
              <section className={`ag-fday${isToday ? ' is-today' : ''}`} aria-label={fmtDayLong(day)}>
                <div className="ag-fday-head" aria-hidden="true">
                  <span>{isToday ? 'Auj.' : Math.round((day.getTime() - today.getTime()) / DAY_MS) === 1 ? 'Dem.' : fmtWeekday(day)}</span>
                  <strong>{day.getDate()}</strong>
                </div>
                <div className="ag-fday-events">
                  {items.length ? (
                    items.map((o) => <EventCard key={`${o.event.id}-${o.start.getTime()}`} occ={o} day={day} onOpen={onOpen} />)
                  ) : (
                    <p className="ag-nothing">Rien de prévu.</p>
                  )}
                </div>
              </section>
            </div>
          )
        })}
        <button className="btn btn-secondary btn-block" onClick={onMore}>Voir la suite</button>
      </div>
    </>
  )
}
