export type Wish = {
  id: string
  space_id: string
  title: string
  category: string
  notes: string | null
  done_on: string | null // AAAA-MM-JJ, null = encore à faire
  done_by: string | null
  created_by: string | null
  created_at: string
}

export const DEFAULT_CATEGORIES = ['Activités', 'Voyages', 'Restos']

/** Catégories par défaut, puis celles créées par vous (ordre alphabétique) */
export function categoriesOf(wishes: Wish[]): string[] {
  const custom = [...new Set(wishes.map((w) => w.category))].filter((c) => !DEFAULT_CATEGORIES.includes(c))
  return [...DEFAULT_CATEGORIES, ...custom.sort((a, b) => a.localeCompare(b, 'fr'))]
}

const CATEGORY_COLORS = ['#C2410C', '#0E7490', '#BE185D', '#6D28D9', '#4D7C0F', '#A16207', '#1D4ED8', '#0F766E']

/** Une couleur par catégorie, dans l'ordre d'affichage */
export const categoryColor = (category: string, categories: string[]) =>
  CATEGORY_COLORS[Math.max(0, categories.indexOf(category)) % CATEGORY_COLORS.length]
