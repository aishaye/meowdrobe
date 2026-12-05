import type { Category } from '@meowdrobe/db'
import { COLORS } from '@/lib/colors'

export type Intent =
  | { kind: 'add' }
  | { kind: 'find'; query: string; category: Category | null; color: string | null }
  | { kind: 'where' }
  | { kind: 'outfit' }
  | { kind: 'move'; query: string }
  | { kind: 'help'; query: string }
  | { kind: 'unknown' }

const CATEGORY_WORDS: Record<string, Category> = {
  coat: 'outerwear', coats: 'outerwear', jacket: 'outerwear', jackets: 'outerwear', parka: 'outerwear', blazer: 'outerwear', outerwear: 'outerwear',
  shoe: 'shoes', shoes: 'shoes', boot: 'shoes', boots: 'shoes', sneaker: 'shoes', sneakers: 'shoes', heels: 'shoes', sandals: 'shoes',
  jeans: 'bottoms', pants: 'bottoms', trousers: 'bottoms', skirt: 'bottoms', skirts: 'bottoms', shorts: 'bottoms', bottoms: 'bottoms',
  shirt: 'tops', shirts: 'tops', tee: 'tops', tshirt: 'tops', top: 'tops', tops: 'tops', sweater: 'tops', hoodie: 'tops', blouse: 'tops', cardigan: 'tops',
  dress: 'dresses', dresses: 'dresses', jumpsuit: 'dresses',
  bag: 'bags', bags: 'bags', backpack: 'bags', tote: 'bags',
  hat: 'accessories', cap: 'accessories', scarf: 'accessories', belt: 'accessories', gloves: 'accessories', accessories: 'accessories', jewelry: 'accessories',
}

const STOPWORDS = new Set(['a', 'an', 'the', 'my', 'me', 'i', 'to', 'in', 'into', 'of', 'for', 'is', 'are', 'do', 'have', 'got', 'please', 'some', 'any', 'where', 'find', 'show', 'search', 'look', 'move', 'put', 'pack', 'take', 'from', 'and', 'with', 'all', 'this', 'that', 'it', 'them', 'did', 'need', 'want', 'which', 'what', 'can', 'would', 'like'])

const ADD = /\b(add|upload|new item|take a photo|snap|scan|photo of)\b/
const WHERE_OVERVIEW = /\b(where (are|is) (my |all my )?(things|clothes|stuff|items|everything)|what('?s| is) in (my|the)|which places?|how many (items|things)|overview)\b/
const FIND = /\b(find|search|show|look for|looking for|do i have|where (is|are) my|which .* do i have)\b/
const OUTFIT = /\b(outfit|outfits|what (should|to) (i )?wear|wear|dress up|look for (today|tomorrow)|plan)\b/
const MOVE = /\b(move|pack|unpack|put .* (in|into)|relocate|transfer)\b/
const HELP = /\b(help|how (do|can|to)|what can you do|tutorial|guide)\b/

export function tokenize(text: string): string[] {
  return text.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').replace(/'s\b/g, '').split(/\s+/).filter(Boolean)
}

export function extractFilters(tokens: string[]): { category: Category | null; color: string | null; rest: string[] } {
  let category: Category | null = null
  let color: string | null = null
  const rest: string[] = []
  for (const tok of tokens) {
    if (!category && CATEGORY_WORDS[tok]) category = CATEGORY_WORDS[tok]
    if (!color && (COLORS as readonly string[]).includes(tok)) color = tok
    if (!STOPWORDS.has(tok)) rest.push(tok)
  }
  return { category, color, rest }
}

/** Детерминированный разбор запроса. Порядок проверок важен: обзор мест раньше поиска, поиск раньше движения. */
export function matchIntent(text: string): Intent {
  const clean = text.trim().toLowerCase().replace(/[‘’]/g, "'")
  if (!clean) return { kind: 'unknown' }
  if (HELP.test(clean)) {
    // Для help стоп-слова оставляем: «delete an item» читается лучше, чем «delete item».
    const q = tokenize(clean.replace(HELP, ' ')).filter((t) => t !== 'i').join(' ')
    return { kind: 'help', query: q }
  }
  if (ADD.test(clean)) return { kind: 'add' }
  if (WHERE_OVERVIEW.test(clean)) return { kind: 'where' }
  if (OUTFIT.test(clean)) return { kind: 'outfit' }
  if (MOVE.test(clean)) {
    const { rest } = extractFilters(tokenize(clean))
    return { kind: 'move', query: rest.join(' ') }
  }
  if (FIND.test(clean)) {
    const { category, color, rest } = extractFilters(tokenize(clean))
    return { kind: 'find', query: rest.join(' '), category, color }
  }
  // Голое название категории или цвета тоже считаем поиском, но только если ничего другого в фразе нет.
  const { category, color, rest } = extractFilters(tokenize(clean))
  if ((category || color) && rest.length <= 2) return { kind: 'find', query: rest.join(' '), category, color }
  return { kind: 'unknown' }
}
