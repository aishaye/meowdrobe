import { generateOutfit } from '@/lib/outfit-generator'
import { traitsOf } from '@/lib/item-traits'
import { classifyWeather } from '@/lib/weather'
import { packingAdvice } from '@/lib/packing'
import { STARTER_ITEMS, starterById, starterToNewItem } from '@/features/starter/catalog'
import { MASCOT_STATES, poseFor, resolveMascotState } from '@/features/mascot/states'
import { planningLine } from '@/features/mascot/messages'
import { currentWeek, plannedCount } from '@/features/plan/useWeekPlan'
import { makeItem } from '@/test/fixtures'
import type { Item } from '@/data/types'

/** Starter-вещь как строка шкафа (то, что реально сохраняется). */
function starterItem(id: string, over: Partial<Item> = {}): Item {
  const n = starterToNewItem(starterById(id)!, null)
  return makeItem({ id, name: n.name, category: n.category, subcategory: n.subcategory ?? null, primaryColor: n.primaryColor, tags: n.tags ?? [], seasons: n.seasons ?? [], source: 'manual', ...over })
}

const seq = (vals: number[]) => {
  let i = 0
  return () => vals[i++ % vals.length]
}

describe('Starter Wardrobe catalog', () => {
  test('has the required essentials with images and full attributes', () => {
    expect(STARTER_ITEMS.length).toBeGreaterThanOrEqual(35)
    for (const s of STARTER_ITEMS) {
      expect(s.image).toBeTruthy()
      expect(s.seasons.length).toBeGreaterThan(0)
      expect(s.tempMin).toBeLessThan(s.tempMax)
      expect(s.styles.length).toBeGreaterThan(0)
    }
    expect(new Set(STARTER_ITEMS.map((s) => s.id)).size).toBe(STARTER_ITEMS.length)
  })

  test('saved starter items round-trip their attributes through tags', () => {
    const tr = traitsOf(starterItem('black-coat'))
    expect(tr).toMatchObject({ layer: 'outer', silhouette: 'straight', tempMin: -15, tempMax: 10, starterId: 'black-coat' })
  })
})

describe('outfit generator', () => {
  const closet = ['white-tee', 'white-tank', 'black-shorts', 'blue-jeans', 'gray-sweater', 'black-coat', 'white-sneakers', 'black-boots', 'sunglasses'].map((id) => starterItem(id))

  test('cold forecast: base + warm layer + coat, boots-class shoes, no shorts or tank', () => {
    const res = generateOutfit({ items: closet, mode: 'weather', tempC: 2, weather: 'cold', silhouette: 'any', rng: seq([0.1, 0.9, 0.2, 0.6]) })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.itemIds).toEqual(expect.arrayContaining(['gray-sweater', 'black-coat', 'blue-jeans']))
    expect(res.itemIds).not.toContain('black-shorts')
    expect(res.itemIds).not.toContain('white-tank')
  })

  test('hot sunny forecast: no coat or sweater, sunglasses added', () => {
    const res = generateOutfit({ items: closet, mode: 'weather', tempC: 30, weather: 'sunny', silhouette: 'any', rng: seq([0.3, 0.7]) })
    expect(res.ok).toBe(true)
    if (!res.ok) return
    expect(res.itemIds).not.toContain('black-coat')
    expect(res.itemIds).not.toContain('gray-sweater')
    expect(res.itemIds).toContain('sunglasses')
  })

  test('silhouette filter is respected', () => {
    const res = generateOutfit({ items: closet, mode: 'random', tempC: null, weather: null, silhouette: 'fitted', rng: Math.random })
    expect(res.ok).toBe(true)
    if (res.ok) expect(res.itemIds).toContain('white-tank')
  })

  test('rejected look is not repeated when another exists', () => {
    const first = generateOutfit({ items: closet, mode: 'random', tempC: null, weather: null, silhouette: 'any', rng: seq([0]) })
    expect(first.ok).toBe(true)
    if (!first.ok) return
    const second = generateOutfit({ items: closet, mode: 'random', tempC: null, weather: null, silhouette: 'any', avoid: [first.key], rng: Math.random })
    expect(second.ok && second.key).not.toBe(first.key)
  })

  test('packed or archived items are never used; empty closet explains itself', () => {
    const res = generateOutfit({ items: [starterItem('white-tee', { availability: 'packed' })], mode: 'random', tempC: null, weather: null, silhouette: 'any' })
    expect(res).toEqual({ ok: false, reason: expect.stringMatching(/empty/) })
    const noBottom = generateOutfit({ items: [starterItem('white-tee')], mode: 'random', tempC: null, weather: null, silhouette: 'any' })
    expect(noBottom).toEqual({ ok: false, reason: expect.stringMatching(/bottom/) })
  })

  test('personal (photo) items work through default traits', () => {
    const own = [makeItem({ id: 'shirt', name: 'Silk shirt', category: 'tops' }), makeItem({ id: 'skirt', name: 'Midi skirt', category: 'bottoms' })]
    const res = generateOutfit({ items: own, mode: 'random', tempC: null, weather: null, silhouette: 'any', rng: seq([0.9]) })
    expect(res.ok && res.itemIds.sort()).toEqual(['shirt', 'skirt'])
  })
})

describe('weather classification uses real thresholds only', () => {
  test.each([
    [-2, -8, 3, 'veryCold'],
    [8, 2, 3, 'cold'],
    [14, 8, 61, 'rainy'],
    [31, 22, 0, 'hot'],
    [20, 12, 0, 'sunny'],
    [18, 11, 3, 'mild'],
  ])('max %d min %d code %d → %s', (tMax, tMin, code, kind) => {
    expect(classifyWeather(tMax, tMin, code)).toBe(kind)
  })
})

describe('mascot state system', () => {
  test('priority: error > processing > reaction > context', () => {
    expect(resolveMascotState({ screen: 'generator', error: true, processing: 'outfit', reaction: 'success' })).toBe('error')
    expect(resolveMascotState({ screen: 'generator', processing: 'outfit', reaction: 'success' })).toBe('processing')
    expect(resolveMascotState({ screen: 'generator', reaction: 'curious', weather: 'cold' })).toBe('curious')
    expect(resolveMascotState({ screen: 'generator', weather: 'veryCold' })).toBe('veryCold')
    expect(resolveMascotState({ screen: 'generator', weather: null })).toBe('idle')
    expect(resolveMascotState({ screen: 'generator', weather: 'mild' })).toBe('idle')
  })

  test('dashboard: sleeping by default, waking on tap, then greeting', () => {
    expect(resolveMascotState({ screen: 'dashboard' })).toBe('sleeping')
    expect(resolveMascotState({ screen: 'dashboard', waking: true })).toBe('waking')
    expect(resolveMascotState({ screen: 'dashboard', awake: true })).toBe('greeting')
  })

  test('poses follow the character sheet positions from the brief', () => {
    expect(MASCOT_STATES.sleeping).toMatchObject({ pose: 'sleeping' })
    expect(poseFor('processing', { processing: 'photo' })).toBe('laptop')
    expect(poseFor('processing', { processing: 'outfit' })).toBe('headphones')
    expect(MASCOT_STATES.organizing.pose).toBe('boxes')
    expect(MASCOT_STATES.selectingClothes.pose).toBe('hanger')
    expect(MASCOT_STATES.photographing.pose).toBe('camera')
    expect(MASCOT_STATES.celebrating.pose).toBe('stars')
    expect(MASCOT_STATES.veryCold.pose).toBe('beanie')
    expect(MASCOT_STATES.packing.pose).toBe('backpack')
    expect(MASCOT_STATES.error.pose).toBe('confused')
    for (const s of ['success', 'celebrating', 'waking'] as const) expect(MASCOT_STATES[s].durationMs).toBeGreaterThan(0)
  })

  test('social state is only entered on a real social event', () => {
    expect(resolveMascotState({ screen: 'friends' })).toBe('idle')
    expect(resolveMascotState({ screen: 'friends', socialEvent: true })).toBe('social')
  })
})

describe('planner progress and packing advice come from data', () => {
  test('progress counts only days whose outfit still exists', () => {
    const week = currentWeek(new Date(2026, 10, 25))
    expect(week[0].short).toBe('MON')
    expect(week).toHaveLength(7)
    const plan = { [week[0].date]: 'a', [week[1].date]: 'gone' }
    expect(plannedCount(week, plan, new Set(['a']))).toBe(1)
    expect(planningLine(2)).toBe('Two days styled. Five more to go.')
    expect(planningLine(7)).toBe('A whole week of looks? Iconic.')
  })

  test('packing advice reflects trip length, packed pieces and forecast', () => {
    const packed = [starterItem('white-tee'), starterItem('blue-jeans')]
    const advice = packingAdvice({ days: 4, packed, minTemp: 4, maxTemp: 12, activities: [] })
    expect(advice).toContain('4 days and 1 top? Should we add another?')
    expect(advice).toContain('No shoes in the suitcase yet.')
    expect(advice).toContain('It drops to 4° there. A coat or jacket would help.')
    expect(packingAdvice({ days: 4, packed, minTemp: null, maxTemp: null, activities: [] }).some((a) => a.includes('°'))).toBe(false)
  })
})

describe('outfit collage layout (flat-lay)', () => {
  const { collageLayout } = jest.requireActual('@/lib/outfit-layout') as typeof import('@/lib/outfit-layout')
  test('main column stacks cap → coat → jeans → shoes; base tee, glasses, bag go to the side', () => {
    const items = ['black-cap', 'white-tee', 'black-coat', 'blue-jeans', 'black-boots', 'black-glasses', 'canvas-tote'].map((id) => starterItem(id))
    const slots = collageLayout(items)
    const role = (id: string) => slots.find((s) => s.itemId === id)!
    expect(['head', 'upper', 'bottom', 'shoes'].map((r) => slots.find((s) => s.role === r)?.itemId)).toEqual(['black-cap', 'black-coat', 'blue-jeans', 'black-boots'])
    expect(role('black-cap').y).toBeLessThan(role('black-coat').y)
    expect(role('black-coat').y).toBeLessThan(role('blue-jeans').y)
    expect(role('blue-jeans').y).toBeLessThan(role('black-boots').y)
    for (const id of ['white-tee', 'black-glasses', 'canvas-tote']) expect(role(id).role).toBe('side')
    expect(role('canvas-tote').x).toBeGreaterThan(role('blue-jeans').x)
    for (const s of slots) {
      expect(s.x).toBeGreaterThanOrEqual(0)
      expect(s.y).toBeGreaterThanOrEqual(0)
      expect(s.x + s.w).toBeLessThanOrEqual(1.0001)
      expect(s.y + s.h).toBeLessThanOrEqual(1.0001)
    }
  })

  test('no accessories: the main column is centred', () => {
    const slots = collageLayout(['white-tee', 'blue-jeans'].map((id) => starterItem(id)))
    expect(slots.every((s) => s.role !== 'side')).toBe(true)
    expect(slots[0].x + slots[0].w / 2).toBeCloseTo(0.5)
  })
})

test('catalog now has 50 basics incl. caps, totes, winter coats, headphones and glasses', () => {
  for (const id of ['black-cap', 'white-cap', 'beige-cap', 'gray-cap', 'canvas-tote', 'black-tote', 'black-puffer', 'camel-coat', 'gray-wool-coat', 'wired-earbuds', 'wired-headphones', 'black-glasses', 'silver-glasses', 'tortoise-sunglasses', 'brown-sunglasses']) expect(starterById(id)).not.toBeNull()
  expect(STARTER_ITEMS).toHaveLength(50)
})
