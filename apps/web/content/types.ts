import type { StickerAlias } from '@/content/stickers'
export type Category = 'tops' | 'layers' | 'bottoms' | 'shoes' | 'bags'
export type Tint = 'lilac' | 'orchid' | 'pink' | 'chrome'
export interface Visual { id: string; label: string; category?: Category; sticker: StickerAlias; image?: string; tint?: Tint }
export interface Look { id: string; title: string; weather: string; occasion: string; mood: 'Clean' | 'Y2K' | 'Night' | 'Soft' | 'Maximal'; visual: Visual }
export interface Outfit { name: string; weather: string; occasion: string; items: [Visual, Visual, Visual, Visual, Visual] } // top, layer, bottom, shoes, bag
export interface WeekDay { day: string; info: string; icon: string; temp: string; look: string; visual: Visual }
