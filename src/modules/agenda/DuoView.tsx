import { useSpace } from '../../context/SpaceContext'
import type { Profile } from '../../lib/supabase'
import { fmtDayLong, fmtWeekday, sameDay, startOfDay } from './dates'
import { eveningFree, hourLabel, onDay, weekDays } from './layout'
import { eventColor, peopleOf, tint } from './colors'
import type { CalEvent, Occurrence } from './types'

type Props = {
  /** Premier des 7 jours affichés */
  from: Date
  occurrences: Occurrence[]
  /** Sans le filtre « Agendas » : un agenda masqué occupe quand même la soirée */
  all: Occurrence[]
  onOpen: (e: CalEvent) => void
  onPlan: (start: Date) => void
}

/** Une colonne chacun, pour voir d'un coup d'œil quand vous êtes libres tous les deux */
export default function DuoView({ from, occurrences, all, onOpen, onPlan }: Props) {
  const { me, partner } = useSpace()
  const today = startOfDay(new Date())
  const days = weekDays(from)
  const free = partner ? days.filter((d) => d >= today && eveningFree(all, d)) : []
  const of = (list: Occurrence[], p: Profile | null) =>
    p ? list.filter((o) => peopleOf(o.event.for_users, me, partner).some((x) => x.id === p.id)) : []

  const plan = (day: Date) => {
    const start = new Date(day)
    start.setHours(19, 30, 0, 0)
    onPlan(start)
  }

  const lane = (day: Date, p: Profile | null) => {
    const shown = of(onDay(occurrences, day), p)
    const hidden = of(onDay(all, day), p).length - shown.length
    return (
      <div className="ag-lane">
        {shown.map((o) => {
          const both = peopleOf(o.event.for_users, me, partner).length > 1
          return (
            <button
              key={`${o.event.id}-${o.start.getTime()}`}
              className="ag-lane-event tint"
              style={tint(eventColor(o.event, me, partner))}
              onClick={() => onOpen(o.event)}
            >
              <span className="ag-event-title">{o.event.title}</span>
              <span className="ag-event-meta">{hourLabel(o, day)}{both ? ' · à deux' : ''}</span>
            </button>
          )
        })}
        {hidden > 0 && <span className="ag-lane-free">{hidden} masqué{hidden > 1 ? 's' : ''}</span>}
        {shown.length === 0 && hidden === 0 && <span className="ag-lane-free">Libre</span>}
      </div>
    )
  }

  return (
    <>
      {partner && (
        <section className="ag-free">
          <h2>{free.length ? 'Soirées libres ensemble' : 'Pas de soirée libre en commun'}</h2>
          {free.length > 0 && (
            <div className="ag-free-days">
              {free.map((d) => (
                <button key={d.getTime()} onClick={() => plan(d)} aria-label={`Prévoir quelque chose : ${fmtDayLong(d)}`}>
                  {fmtWeekday(d)} {d.getDate()}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="ag-duo-head">
        <span>{me?.display_name}</span>
        <span />
        <span>{partner?.display_name ?? 'En attente'}</span>
      </div>
      {days.map((day) => {
        const cls = [
          'ag-duo-day',
          sameDay(day, today) && 'is-today',
          day < today && 'is-past',
          free.includes(day) && onDay(all, day).length === 0 && 'is-free',
        ].filter(Boolean).join(' ')
        return (
          <section key={day.getTime()} className={cls} aria-label={fmtDayLong(day)}>
            {lane(day, me)}
            <div className="ag-fday-head" aria-hidden="true">
              <span>{fmtWeekday(day)}</span>
              <strong>{day.getDate()}</strong>
            </div>
            {lane(day, partner)}
          </section>
        )
      })}
    </>
  )
}
