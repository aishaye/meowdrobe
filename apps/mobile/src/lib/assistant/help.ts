import articles from '@/content/help.json'

export interface HelpArticle {
  slug: string
  title: string
  body: string
  keywords: string[]
}

export const HELP_ARTICLES: HelpArticle[] = articles as HelpArticle[]

/** Поиск по статьям: заголовок весит больше ключевых слов, те больше текста. Пустой запрос возвращает всё. */
export function searchHelp(query: string): HelpArticle[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...HELP_ARTICLES]
  const tokens = q.split(/\s+/)
  const scored = HELP_ARTICLES.map((a) => {
    let score = 0
    for (const t of tokens) {
      if (a.title.toLowerCase().includes(t)) score += 3
      if (a.keywords.some((k) => k.includes(t))) score += 2
      if (a.body.toLowerCase().includes(t)) score += 1
    }
    return { a, score }
  })
  return scored.filter((s) => s.score > 0).sort((x, y) => y.score - x.score).map((s) => s.a)
}

export function helpArticle(slug: string): HelpArticle | null {
  return HELP_ARTICLES.find((a) => a.slug === slug) ?? null
}
