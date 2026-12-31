import type { Profile } from '../lib/supabase'

/** Pastilles rondes avec l'initiale des personnes concernées */
export default function Avatars({ people }: { people: Profile[] }) {
  return (
    <span className="avatars" role="img" aria-label={people.map((p) => p.display_name).join(' et ')}>
      {people.map((p) => (
        <span key={p.id} style={{ background: p.color }}>{(p.display_name.trim()[0] ?? '?').toUpperCase()}</span>
      ))}
    </span>
  )
}
