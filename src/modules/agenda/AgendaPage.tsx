import { useCallback, useMemo, useRef, useState, type TouchEvent } from 'react'
import { IconChevronLeft, IconChevronRight, IconFilter, IconPlus } from '../../components/Icons'
import { useSpace } from '../../context/SpaceContext'
import {
  addDays, addMonths, endOfDay, fmtMonthYear, fmtShort, fmtWeekRange, fmtWeekday, sameDay, startOfDay, startOfMonth, startOfWeek,
} from './dates'
import { expand } from './recurrence'
import { useEvents } from './useEvents'
import { buildGroups, sourceKey, useHiddenSources, useSourceColors, useSourceNames } from './filter'
import FilterSheet from './FilterSheet'
import DayView from './DayView'
import WeekView from './WeekView'
import MonthView from './MonthView'
import EventSheet from './EventSheet'
import ExternalEventSheet from './ExternalEventSheet'
import CountersBand from '../compteurs/CountersBand'
import type { CalEvent } from './types'
import './agenda.css'

type View = 'day' | 'week' | 'month'
const VIEWS: [View, string][] = [['day', 'Jour'], ['week', 'Semaine'], ['month', 'Mois']]
const VIEW_KEY = 'jurassic.agenda.view'

function savedView(): View {
  try {
    const v = localStorage.getItem(VIEW_KEY)
    return v === 'day' || v === 'month' ? v : 'week'
  } catch {
    return 'week'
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
  const [cursor, setCursor] = useState(() => startOfDay(new Date()))
  const [sheet, setSheet] = useState<Sheet | null>(null)

  const changeView = (v: View) => {
    setView(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* stockage indisponible : pas grave */
    }
  }

  const weekStart = startOfWeek(cursor)
  const range = useMemo(() => {
    if (view === 'day') return { from: startOfDay(cursor), to: endOfDay(cursor) }
    const from = view === 'week' ? startOfWeek(cursor) : startOfWeek(startOfMonth(cursor))
    return { from, to: endOfDay(addDays(from, view === 'week' ? 6 : 41)) }
  }, [view, cursor])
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

  const move = useCallback(
    (dir: 1 | -1) => {
      if (view === 'day') setCursor((c) => addDays(c, dir))
      else if (view === 'week') setCursor((c) => addDays(c, 7 * dir))
      else setCursor((c) => addMonths(c, dir))
    },
    [view],
  )

  // Glisser vers la gauche / la droite : période suivante / précédente (jour, semaine ou mois)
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

  const today = startOfDay(new Date())
  const newEventDate =
    view === 'day'
      ? cursor
      : view === 'week'
        ? today >= weekStart && today <= addDays(weekStart, 6) ? today : weekStart
        : cursor.getMonth() === today.getMonth() && cursor.getFullYear() === today.getFullYear() ? today : startOfMonth(cursor)

  // Depuis le mois, toucher une case ouvre ce jour (sans changer la vue mémorisée)
  const pickDay = useCallback((day: Date) => {
    setCursor(day)
    setView('day')
  }, [])

  const openEvent = useCallback((event: CalEvent) => setSheet({ event, date: new Date(event.start_at) }), [])
  const closeFilter = useCallback(() => setFilterOpen(false), [])
  const closeSheet = useCallback(() => setSheet(null), [])

  const period =
    view === 'day'
      ? `${fmtWeekday(cursor)} ${fmtShort(cursor)}${sameDay(cursor, today) ? ' · auj.' : ''}`
      : view === 'week'
        ? fmtWeekRange(weekStart)
        : fmtMonthYear(cursor)

  return (
    <div className={`agenda${view === 'week' ? '' : ' is-fill'}`}>
      <CountersBand />

      <div className="ag-toolbar">
        <div className="segmented segmented-compact" role="tablist" aria-label="Affichage">
          {VIEWS.map(([v, label]) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => changeView(v)}>{label}</button>
          ))}
        </div>
        <button
          className={`ag-filter-btn${filtered ? ' is-on' : ''}`}
          onClick={() => setFilterOpen(true)}
          aria-label={filtered ? 'Choisir les agendas affichés (certains sont masqués)' : 'Choisir les agendas affichés'}
        >
          <IconFilter size={18} /> Agendas
        </button>
      </div>
      <div className="ag-toolbar">
        <div className="ag-nav">
          <button className="icon-btn" onClick={() => move(-1)} aria-label="Période précédente"><IconChevronLeft /></button>
          <button className="ag-period" onClick={() => setCursor(today)} title="Revenir à aujourd’hui">{period}</button>
          <button className="icon-btn" onClick={() => move(1)} aria-label="Période suivante"><IconChevronRight /></button>
        </div>
        <button className="ag-add" onClick={() => setSheet({ event: null, date: newEventDate })} aria-label="Nouvel événement">
          <IconPlus size={24} />
        </button>
      </div>

      {error && <p className="msg msg-error">Impossible de charger l’agenda : {error}</p>}

      <div className="ag-swipe" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {loading ? (
          <p className="muted ag-loading">Chargement de l’agenda…</p>
        ) : view === 'day' ? (
          <DayView
            day={cursor}
            occurrences={occurrences}
            onOpen={openEvent}
            onAdd={(start) => setSheet({ event: null, date: start, timed: true })}
          />
        ) : view === 'week' ? (
          <WeekView weekStart={weekStart} occurrences={occurrences} onOpen={openEvent} onAdd={(d) => setSheet({ event: null, date: d })} />
        ) : (
          <MonthView month={cursor} occurrences={occurrences} onPick={pickDay} />
        )}
      </div>

      {filterOpen && <FilterSheet groups={groups} hidden={hidden} colors={colors} names={names} onName={setName} onChange={setVisible} onColor={setColor} onClose={closeFilter} />}

      {sheet?.event?.external ? (
        <ExternalEventSheet event={sheet.event} onClose={closeSheet} />
      ) : (
        sheet && <EventSheet event={sheet.event} date={sheet.date} timed={sheet.timed} onClose={closeSheet} onSaved={reload} />
      )}
    </div>
  )
}
