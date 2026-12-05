import type { Item } from '@/data/types'
import type { MascotPose } from '@/features/mascot/states'
import { traitsOf } from './item-traits'
import { isEyewear, isHeadphones, isHeadwear } from './outfit-layout'

/**
 * Друзья без сервера: основательницы Meowdrobe — встроенные профили, они в друзьях у каждого
 * нового пользователя, поэтому раздел никогда не пустой. Их ответы заранее написаны (автоматические),
 * и это честно подписано в интерфейсе.
 */
export type FounderId = 'aisha' | 'aliya'
export interface Founder {
  id: FounderId
  name: string
  role: string
  avatar: MascotPose
  /** Ответы на выполненный челлендж. */
  cheers: string[]
  /** Подпись к образу, который основательница «собрала» для пользователя. */
  styledNotes: string[]
}

export const FOUNDERS: Founder[] = [
  {
    id: 'aisha',
    name: 'Aisha',
    role: 'Founder',
    avatar: 'sunglasses',
    cheers: ['Okay, this eats. Challenge done.', 'Saved this one to my inspo. Done and done.'],
    styledNotes: ['Pulled this from your closet. Trust me on this one.', 'Wear this and send me a mirror pic.'],
  },
  {
    id: 'aliya',
    name: 'Aliya',
    role: 'Co-founder',
    avatar: 'headphones',
    cheers: ['Clean. Challenge complete.', 'Love how you styled it. Counted.'],
    styledNotes: ['Built this from what you already own.', 'This one is giving main character.'],
  },
]

export const founderById = (id: string) => FOUNDERS.find((f) => f.id === id) ?? null

export interface Challenge {
  id: string
  host: FounderId
  title: string
  rule: string
  /** null — образ подходит, иначе понятная причина, почему нет. */
  check: (items: Item[]) => string | null
}

const CLOTHES = new Set(['tops', 'bottoms', 'dresses', 'outerwear'])
const isAccessory = (i: Item) => i.category === 'bags' || i.category === 'accessories' || isEyewear(i) || isHeadwear(i) || isHeadphones(i)

export const CHALLENGES: Challenge[] = [
  {
    id: 'monochrome',
    host: 'aisha',
    title: 'One color, head to toe',
    rule: 'Every piece of clothing in the look is the same color. Accessories don\'t count.',
    check: (items) => {
      const clothes = items.filter((i) => CLOTHES.has(i.category))
      if (clothes.length < 2) return 'Use at least two pieces of clothing.'
      const colors = [...new Set(clothes.map((i) => i.primaryColor ?? 'unknown'))]
      if (colors.includes('unknown')) return 'Some pieces have no color set yet. Add colors in the closet first.'
      return colors.length === 1 ? null : `This look mixes ${colors.join(', ')}. One color only.`
    },
  },
  {
    id: 'five-pieces',
    host: 'aliya',
    title: 'Five pieces, one look',
    rule: 'Exactly five pieces, accessories included.',
    check: (items) => (items.length === 5 ? null : `This look has ${items.length} ${items.length === 1 ? 'piece' : 'pieces'}. It needs exactly five.`),
  },
  {
    id: 'layer-up',
    host: 'aisha',
    title: 'Layer it up',
    rule: 'A top plus at least one layer over it: a sweater, hoodie, jacket or coat.',
    check: (items) => {
      const tops = items.filter((i) => i.category === 'tops')
      const layers = tops.filter((i) => traitsOf(i).layer === 'mid').length + items.filter((i) => i.category === 'outerwear').length
      if (!tops.some((i) => traitsOf(i).layer === 'base') && !items.some((i) => i.category === 'dresses')) return 'Start with a base top (or a dress) underneath.'
      return layers >= 1 ? null : 'Add a sweater, hoodie, jacket or coat on top.'
    },
  },
  {
    id: 'finish-it',
    host: 'aliya',
    title: 'Finish it off',
    rule: 'At least two accessories: a bag, glasses, a cap, a belt or headphones.',
    check: (items) => {
      const n = items.filter(isAccessory).length
      return n >= 2 ? null : `${n === 0 ? 'No accessories yet' : 'Only one accessory'}. Add ${n === 0 ? 'two' : 'one more'}.`
    },
  },
]

export const challengeById = (id: string) => CHALLENGES.find((c) => c.id === id) ?? null

/** Состояние раздела в profiles.preferences.friends. */
export const FRIENDS_PREF = 'friends'
export type ChallengeEntry = { status: 'joined' | 'done'; outfitId?: string; at: string }
export type StyledLook = { id: string; from: FounderId; itemIds: string[]; note: string; at: string; savedOutfitId?: string }
export interface FriendsState {
  challenges: Record<string, ChallengeEntry>
  styled: StyledLook[]
  invites: number
}

export function parseFriends(v: unknown): FriendsState {
  const o = v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
  const challenges: Record<string, ChallengeEntry> = {}
  if (o.challenges && typeof o.challenges === 'object') {
    for (const [k, e] of Object.entries(o.challenges as Record<string, unknown>)) {
      const x = e as Record<string, unknown> | null
      if (x && (x.status === 'joined' || x.status === 'done') && typeof x.at === 'string') challenges[k] = { status: x.status, at: x.at, ...(typeof x.outfitId === 'string' ? { outfitId: x.outfitId } : {}) }
    }
  }
  const styled = Array.isArray(o.styled)
    ? o.styled.filter((s): s is StyledLook => !!s && typeof s === 'object' && typeof s.id === 'string' && (s.from === 'aisha' || s.from === 'aliya') && Array.isArray(s.itemIds) && typeof s.at === 'string')
    : []
  return { challenges, styled, invites: typeof o.invites === 'number' ? o.invites : 0 }
}

/** Предсказуемый выбор реплики по ключу (без случайности в рендере). */
export function pickLine(lines: string[], key: string): string {
  let h = 0
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return lines[h % lines.length]
}

export function inviteMessage(link: string | null): string {
  return link ? `I'm building outfits from my own closet on Meowdrobe. Join me: ${link}` : "I'm building outfits from my own closet on Meowdrobe. Come join me there."
}
