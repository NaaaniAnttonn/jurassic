import { useCallback, useEffect, useMemo, useRef, useState, type TouchEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { IconChevronLeft, IconChevronRight, IconFilter } from '../../components/Icons'
import { AddButton, TopbarActions, useTopbarTitle } from '../../components/Topbar'
import { useSpace } from '../../context/SpaceContext'
import { addDays, addMonths, endOfDay, fmtMonth, fmtWeekRange, sameDay, startOfDay, startOfMonth, startOfWeek } from './dates'
import { expand } from './recurrence'
import { useEvents } from './useEvents'
import { buildGroups, sourceKey, useHiddenSources, useSourceColors, useSourceNames } from './filter'
import FilterSheet from './FilterSheet'
import FeedView from './FeedView'
import DuoView from './DuoView'
import MonthView from './MonthView'
import EventSheet from './EventSheet'
import ExternalEventSheet from './ExternalEventSheet'
import CountersBand from '../compteurs/CountersBand'
import type { CalEvent } from './types'
import './agenda.css'

type View = 'month' | 'feed' | 'duo'
const VIEWS: [View, string][] = [['month', 'Mois'], ['feed', 'Fil'], ['duo', 'Nous deux']]
const VIEW_KEY = 'jurassic.agenda.view'
const FEED_DAYS = 30

function savedView(): View {
  try {
    const v = localStorage.getItem(VIEW_KEY)
    return v === 'feed' || v === 'duo' ? v : 'month'
  } catch {
    return 'month'
  }
}

type Sheet = { event: CalEvent | null; date: Date; timed?: boolean }

export default function AgendaPage() {
  const { events, loading, error, reload } = useEvents()
  const { me, partner } = useSpace()
  const { hidden, setVisible } = useHiddenSources()
  const [colors, setColor] = useSourceColors()
  const [names, setName] = useSourceNames()
  const [filterOpen, setFilterOpen] = useState(false)
  const [view, setView] = useState<View>(savedView)
  const [cursor, setCursor] = useState(() => startOfDay(new Date())) // jour choisi
  const [feedDays, setFeedDays] = useState(FEED_DAYS)
  const [sheet, setSheet] = useState<Sheet | null>(null)

  // Bouton + du widget : /agenda?nouveau=1
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    if (!params.has('nouveau')) return
    setSheet({ event: null, date: startOfDay(new Date()) })
    const next = new URLSearchParams(params)
    next.delete('nouveau')
    setParams(next, { replace: true })
  }, [params, setParams])

  const changeView = (v: View) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* stockage indisponible : pas grave */
    }
  }

  const weekStart = startOfWeek(cursor)
  // « Nous deux » : les 7 prochains jours quand on est sur la semaine en cours, sinon la semaine choisie
  const today = startOfDay(new Date())
  const duoStart = weekStart.getTime() === startOfWeek(today).getTime() ? today : weekStart
  const duoTime = duoStart.getTime()
  const range = useMemo(() => {
    if (view === 'month') {
      const from = startOfWeek(startOfMonth(cursor))
      return { from, to: endOfDay(addDays(from, 41)) }
    }
    if (view === 'duo') return { from: new Date(duoTime), to: endOfDay(addDays(new Date(duoTime), 6)) }
    return { from: startOfWeek(cursor), to: endOfDay(addDays(cursor, feedDays)) }
  }, [view, cursor, feedDays, duoTime])
  // Agendas cochés / décochés, couleur et nom choisis pour chacun
  const groups = useMemo(() => buildGroups(events, me, partner), [events, me, partner])
  const filtered = groups.some((g) => g.sources.some((s) => hidden.has(s.key)))
  const shown = useMemo(
    () =>
      events.flatMap((ev) => {
        const key = sourceKey(ev, me, partner)
        if (hidden.has(key)) return []
        const external = ev.external && names[key] ? { ...ev.external, calendarName: names[key].trim() } : ev.external
        return [{ ...ev, external, displayColor: colors[key] }]
      }),
    [events, hidden, colors, names, me, partner],
  )
  const occurrences = useMemo(() => expand(shown, range.from, range.to), [shown, range])
  const allOccurrences = useMemo(() => expand(events, range.from, range.to), [events, range])

  const select = useCallback((day: Date) => {
    setCursor(startOfDay(day))
    setFeedDays(FEED_DAYS)
  }, [])

  // Mois ou semaine d'avant / d'après ; on retombe sur aujourd'hui quand il est dans la période
  const move = useCallback(
    (dir: 1 | -1) => {
      const now = new Date()
      if (view === 'month') {
        const next = addMonths(cursor, dir)
        select(startOfMonth(now).getTime() === startOfMonth(next).getTime() ? now : next)
      } else {
        const next = addDays(startOfWeek(cursor), 7 * dir)
        select(startOfWeek(now).getTime() === next.getTime() ? now : next)
      }
    },
    [view, cursor, select],
  )

  // Glisser vers la gauche / la droite : période suivante / précédente (semaine ou mois)
  const touch = useRef<{ x: number; y: number } | null>(null)
  const onTouchStart = (e: TouchEvent) => {
    touch.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null
  }
  const onTouchEnd = (e: TouchEvent) => {
    if (!touch.current) return
    const dx = e.changedTouches[0].clientX - touch.current.x
    const dy = e.changedTouches[0].clientY - touch.current.y
    touch.current = null
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) move(dx < 0 ? 1 : -1)
  }

  const openEvent = useCallback((event: CalEvent) => setSheet({ event, date: new Date(event.start_at) }), [])
  const closeFilter = useCallback(() => setFilterOpen(false), [])
  const closeSheet = useCallback(() => setSheet(null), [])

  const year = cursor.getFullYear() === today.getFullYear() ? '' : ` ${cursor.getFullYear()}`
  useTopbarTitle(fmtMonth(view === 'duo' ? duoStart : cursor), view === 'month' ? (year.trim() || undefined) : fmtWeekRange(view === 'duo' ? duoStart : weekStart) + year)

  return (
    <div className={`agenda is-${view}`}>
      <TopbarActions>
        <button
          type="button"
          className={`round-btn${filtered ? ' is-on' : ''}`}
          onClick={() => setFilterOpen(true)}
          aria-label={filtered ? 'Choisir les agendas affichés (certains sont masqués)' : 'Choisir les agendas affichés'}
        >
          <IconFilter size={22} />
        </button>
        <AddButton label="Nouvel événement" onClick={() => setSheet({ event: null, date: cursor })} />
      </TopbarActions>

      <CountersBand />

      <div className="ag-toolbar">
        <div className="segmented segmented-compact" role="tablist" aria-label="Affichage">
          {VIEWS.map(([v, label]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => changeView(v)}>{label}</button>
          ))}
        </div>
        <div className="ag-nav">
          {!sameDay(cursor, today) && <button className="ag-today" onClick={() => select(today)}>Auj.</button>}
          <button className="icon-btn" onClick={() => move(-1)} aria-label={view === 'month' ? 'Mois précédent' : 'Semaine précédente'}><IconChevronLeft /></button>
          <button className="icon-btn" onClick={() => move(1)} aria-label={view === 'month' ? 'Mois suivant' : 'Semaine suivante'}><IconChevronRight /></button>
        </div>
      </div>

      {error && <p className="msg msg-error">Impossible de charger l’agenda : {error}</p>}

      <div className="ag-swipe" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {loading ? (
          <p className="muted ag-loading">Chargement de l’agenda…</p>
        ) : view === 'month' ? (
          <MonthView selected={cursor} occurrences={occurrences} onSelect={select} onOpen={openEvent} />
        ) : view === 'feed' ? (
          <FeedView from={cursor} days={feedDays} occurrences={occurrences} onSelect={select} onOpen={openEvent} onMore={() => setFeedDays((n) => n + FEED_DAYS)} />
        ) : (
          <DuoView
            from={duoStart}
            occurrences={occurrences}
            all={allOccurrences}
            onOpen={openEvent}
            onPlan={(start) => setSheet({ event: null, date: start, timed: true })}
          />
        )}
      </div>

      {filterOpen && (
        <FilterSheet groups={groups} hidden={hidden} colors={colors} names={names} onName={setName} onChange={setVisible} onColor={setColor} onClose={closeFilter} />
      )}

      {sheet?.event?.external ? (
        <ExternalEventSheet event={sheet.event} onClose={closeSheet} />
      ) : (
        sheet && <EventSheet event={sheet.event} date={sheet.date} timed={sheet.timed} onClose={closeSheet} onSaved={reload} />
      )}
    </div>
  )
}
