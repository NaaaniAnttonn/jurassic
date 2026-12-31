// Le code des 4 pastilles : une couleur = un besoin, envoyé en une touche à l'autre
export type PastilleId = 'vert' | 'jaune' | 'rouge' | 'blanc'

export type Pastille = {
  id: PastilleId
  emoji: string
  label: string
  /** Ce que la pastille veut dire (texte de la notification) */
  meaning: string
  color: string
}

export const PASTILLES: Pastille[] = [
  { id: 'vert', emoji: '🟢', label: 'Vert', meaning: 'Tout va bien. Je pense à toi, c’est tout. Pas besoin de répondre.', color: '#6FBF8A' },
  { id: 'jaune', emoji: '🟡', label: 'Jaune', meaning: 'Petit coup d’angoisse. Un mot de toi suffit, même juste « je suis là ».', color: '#F2C94C' },
  { id: 'rouge', emoji: '🔴', label: 'Rouge', meaning: 'Ça ne va pas du tout. J’ai besoin qu’on s’appelle ce soir.', color: '#E5636A' },
  { id: 'blanc', emoji: '⚪', label: 'Blanc', meaning: 'Je suis occupé·e, je ne peux pas répondre, mais je pense à toi.', color: '#FFFFFF' },
]

export const findPastille = (id: string | null) => PASTILLES.find((p) => p.id === id) ?? null

/** Réponse rapide proposée quand on reçoit une pastille */
export const QUICK_REPLY: Record<PastilleId, { button: string; title: (name: string) => string; body: string } | 'pastille'> = {
  vert: 'pastille',
  blanc: 'pastille',
  jaune: { button: 'Répondre « Je suis là »', title: (n) => `${n} : je suis là`, body: 'En réponse à ta pastille jaune 🟡' },
  rouge: { button: 'Répondre « On s’appelle ce soir »', title: (n) => `${n} : on s’appelle ce soir`, body: 'En réponse à ta pastille rouge 🔴' },
}
