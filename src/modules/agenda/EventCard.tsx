import { useSpace } from '../../context/SpaceContext'
import Avatars from '../../components/Avatars'
import { IconBell, IconLock, IconRepeat } from '../../components/Icons'
import { eventColor, peopleOf, tint } from './colors'
import { spanLabel } from './layout'
import type { CalEvent, Occurrence } from './types'

export default function EventCard({ occ, day, onOpen }: { occ: Occurrence; day: Date; onOpen: (e: CalEvent) => void }) {
  const { me, partner } = useSpace()
  const { event } = occ
  const meta = [spanLabel(occ, day), event.external?.calendarName, event.location].filter(Boolean).join(' · ')

  return (
    <button className="ag-event tint" style={tint(eventColor(event, me, partner))} onClick={() => onOpen(event)}>
      <span className="ag-event-main">
        <span className="ag-event-title">{event.title}</span>
        <span className="ag-event-meta">
          {meta}
          {event.recurrence && <IconRepeat size={14} />}
          {event.reminder_minutes !== null && <IconBell size={14} />}
          {event.is_private && <IconLock size={14} />}
        </span>
      </span>
      <Avatars people={peopleOf(event.for_users, me, partner)} />
    </button>
  )
}
