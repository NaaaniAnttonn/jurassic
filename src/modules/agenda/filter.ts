import { useCallback, useMemo, useState } from 'react'
import type { Profile } from '../../lib/supabase'
import type { CalEvent } from './types'

/** Une ligne à cocher : événements créés dans Jurassic, ou agenda importé */
export type Source = { key: string; label: string; color: string }
export type SourceGroup = { title: string; sources: Source[] }

const STORE_KEY = 'jurassic.agenda.hidden'

/** À quelle ligne du filtre appartient un événement */
export function sourceKey(ev: CalEvent, me: Profile | null, partner: Profile | null): string {
  if (ev.external) return `ext:${ev.external.calendarId}`
  const hasPartner = !!partner && ev.for_users.includes(partner.id)
  const hasMe = !!me && ev.for_users.includes(me.id)
  if (hasPartner && hasMe) return 'jurassic:both'
  return hasPartner ? `jurassic:${partner.id}` : `jurassic:${me?.id}`
}

/** Agendas disponibles, rangés par personne (les importés sont déduits des événements reçus) */
export function buildGroups(events: CalEvent[], me: Profile | null, partner: Profile | null): SourceGroup[] {
  const imported = new Map<string, Map<string, string>>() // personne → (id de l'agenda → nom)
  for (const ev of events) {
    if (!ev.external) continue
    const byId = imported.get(ev.created_by) ?? new Map<string, string>()
    byId.set(ev.external.calendarId, ev.external.calendarName)
    imported.set(ev.created_by, byId)
  }
  const personGroup = (p: Profile, title: string): SourceGroup => ({
    title,
    sources: [
      { key: `jurassic:${p.id}`, label: 'Jurassic', color: p.color },
      ...[...(imported.get(p.id) ?? [])]
        .map(([id, label]) => ({ key: `ext:${id}`, label, color: p.color }))
        .sort((a, b) => a.label.localeCompare(b.label, 'fr')),
    ],
  })
  const groups: SourceGroup[] = []
  if (me) groups.push(personGroup(me, 'Toi'))
  if (partner) {
    groups.push(personGroup(partner, partner.display_name))
    groups.push({ title: 'Vous deux', sources: [{ key: 'jurassic:both', label: 'Événements à deux', color: 'var(--moss)' }] })
  }
  return groups
}

function readHidden(): string[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORE_KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((k): k is string => typeof k === 'string') : []
  } catch {
    return []
  }
}

/** Agendas décochés, mémorisés sur cet appareil. On retient les masqués : un nouvel agenda est visible d'office. */
export function useHiddenSources() {
  const [keys, setKeys] = useState<string[]>(readHidden)
  const hidden = useMemo(() => new Set(keys), [keys])
  const setVisible = useCallback((changed: string[], visible: boolean) => {
    setKeys((prev) => {
      const rest = prev.filter((k) => !changed.includes(k))
      const next = visible ? rest : [...rest, ...changed]
      try {
        localStorage.setItem(STORE_KEY, JSON.stringify(next))
      } catch {
        /* stockage indisponible : le choix vaut pour cette session */
      }
      return next
    })
  }, [])
  return { hidden, setVisible }
}
