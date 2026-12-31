import type { CSSProperties } from 'react'
import type { Profile } from '../../lib/supabase'
import type { CalEvent } from './types'

/** Couleur de ce qui concerne les deux (événements, tâches), sauf autre choix */
export const TOGETHER = '#3F8F5A'

/** Personnes concernées (toi par défaut) */
export function peopleOf(forUsers: string[], me: Profile | null, partner: Profile | null): Profile[] {
  const people = [me, partner].filter((p): p is Profile => !!p && forUsers.includes(p.id))
  return people.length ? people : me ? [me] : []
}

/** Couleur choisie pour l'agenda, sinon celle de la personne, sinon celle du couple */
export function eventColor(ev: CalEvent, me: Profile | null, partner: Profile | null): string {
  if (ev.displayColor) return ev.displayColor
  const people = peopleOf(ev.for_users, me, partner)
  return people.length > 1 ? TOGETHER : people[0]?.color ?? TOGETHER
}

/** À poser avec la classe .tint (carte teintée) ou .tint-mark (trait, point) : voir index.css */
export const tint = (color: string) => ({ '--c': color }) as CSSProperties

/** Libellé texte (pour ne pas dépendre uniquement de la couleur) */
export function whoLabel(ev: CalEvent, me: Profile | null, partner: Profile | null): string {
  const people = peopleOf(ev.for_users, me, partner)
  if (people.length > 1) return 'Vous deux'
  return people[0] && people[0].id === partner?.id ? partner.display_name : 'Toi'
}
