import { useCallback, useMemo, useState } from 'react'
import type { Profile } from '../../lib/supabase'
import { TOGETHER } from './colors'
import type { CalEvent } from './types'

/** Une ligne à cocher : événements créés dans Jurassic, ou agenda importé */
export type Source = {
  key: string
  label: string
  /** Couleur par défaut */
  color: string
}
export type SourceGroup = { title: string; sources: Source[] }

const STORE_KEY = 'jurassic.agenda.hidden'
const COLORS_KEY = 'jurassic.agenda.colors'
const NAMES_KEY = 'jurassic.agenda.names'

/** Couleurs proposées : toutes assez foncées pour rester lisibles sous un texte blanc */
export const PALETTE: [string, string][] = [
  ['#B91C1C', 'Rouge'], ['#C2410C', 'Orange'], ['#A16207', 'Ocre'], ['#4D7C0F', 'Olive'],
  ['#15803D', 'Vert'], ['#0F766E', 'Émeraude'], ['#0E7490', 'Bleu canard'], ['#1D4ED8', 'Bleu'],
  ['#6D28D9', 'Violet'], ['#A21CAF', 'Prune'], ['#BE185D', 'Rose'], ['#57534E', 'Gris'],
]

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
    groups.push({ title: 'Vous deux', sources: [{ key: 'jurassic:both', label: 'Événements à deux', color: TOGETHER }] })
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

function readMap(storeKey: string, valid: (v: string) => boolean): Record<string, string> {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storeKey) ?? '{}')
    if (!raw || typeof raw !== 'object') return {}
    return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === 'string' && valid(v)))
  } catch {
    return {}
  }
}

/** Réglage par agenda, mémorisé sur cet appareil (null = valeur par défaut) */
function useSourceMap(storeKey: string, valid: (v: string) => boolean) {
  const [map, setMap] = useState<Record<string, string>>(() => readMap(storeKey, valid))
  const setValue = useCallback(
    (key: string, value: string | null) => {
      setMap((prev) => {
        const next = { ...prev }
        if (value) next[key] = value
        else delete next[key]
        try {
          localStorage.setItem(storeKey, JSON.stringify(next))
        } catch {
          /* stockage indisponible : le choix vaut pour cette session */
        }
        return next
      })
    },
    [storeKey],
  )
  return [map, setValue] as const
}

/** Réglages de l'agenda sur cet appareil, repris par le widget */
export const savedPrefs = () => ({
  hidden: readHidden(),
  colors: readMap(COLORS_KEY, isPaletteColor),
  names: readMap(NAMES_KEY, isName),
})

const isPaletteColor = (v: string) => PALETTE.some(([hex]) => hex === v)
const isName = (v: string) => v.trim() !== ''

export const useSourceColors = () => useSourceMap(COLORS_KEY, isPaletteColor)
export const useSourceNames = () => useSourceMap(NAMES_KEY, isName)
