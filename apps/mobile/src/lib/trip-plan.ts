import type { Item } from '@/data/types'
import { generateOutfit, type GenerateResult } from './outfit-generator'
import type { DayWeather } from './weather'

/** Даты поездки: start (YYYY-MM-DD) и ещё days − 1 дней подряд. */
export function tripDates(start: string, days: number): string[] {
  const [y, m, d] = start.split('-').map(Number)
  return Array.from({ length: Math.max(1, days) }, (_, i) => {
    const dt = new Date(y, m - 1, d + i)
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
  })
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** «Thu 4 Dec». */
export function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return `${DOW[dt.getDay()]} ${d} ${MON[m - 1]}`
}

/** «4–7 Dec» или «30 Dec – 2 Jan». */
export function rangeLabel(dates: string[]): string {
  const [a, b] = [dates[0], dates[dates.length - 1]]
  const [, am, ad] = a.split('-').map(Number)
  const [, bm, bd] = b.split('-').map(Number)
  if (a === b) return `${ad} ${MON[am - 1]}`
  return am === bm ? `${ad}–${bd} ${MON[am - 1]}` : `${ad} ${MON[am - 1]} – ${bd} ${MON[bm - 1]}`
}

export type TripDay = { date: string; weather: DayWeather | null; result: GenerateResult }

/**
 * Образы на каждый день поездки только из того, что лежит в чемодане.
 * Если на день есть прогноз, подбираем по погоде, иначе как Randomizer.
 * Одинаковые комбинации не повторяем, пока есть из чего выбрать.
 */
export function planTrip(input: { packed: Item[]; dates: string[]; forecast: DayWeather[]; rng?: () => number }): TripDay[] {
  const used: string[] = []
  return input.dates.map((date) => {
    const weather = input.forecast.find((d) => d.date === date) ?? null
    const result = generateOneDay({ packed: input.packed, weather, avoid: used, rng: input.rng })
    if (result.ok) used.push(result.key)
    return { date, weather, result }
  })
}

export function generateOneDay(input: { packed: Item[]; weather: DayWeather | null; avoid: string[]; rng?: () => number }): GenerateResult {
  const base = { items: input.packed, silhouette: 'any' as const, rng: input.rng }
  const run = (avoid: string[]) =>
    input.weather
      ? generateOutfit({ ...base, mode: 'weather', tempC: input.weather.feels, weather: input.weather.kind, avoid })
      : generateOutfit({ ...base, mode: 'random', tempC: null, weather: null, avoid })
  let res = run(input.avoid)
  // В чемодане мало вещей: лучше повторить образ, чем оставить день пустым.
  if (!res.ok && input.avoid.length) {
    const again = run([])
    if (again.ok) res = again
  }
  // Тексты генератора говорят про шкаф; здесь речь о чемодане.
  const fix = (s: string) => s.replace(/your closet/gi, 'the suitcase').replace('the suitcase is empty. Add a few pieces or pick from the Starter Wardrobe.', 'The suitcase is empty. Pack a few pieces first.').replace(/Try the Randomizer, or add/, 'Pack')
  if (!res.ok && /closet is empty/i.test(res.reason)) return { ok: false, reason: 'The suitcase is empty. Pack a few pieces first.' }
  return res.ok ? { ...res, notes: res.notes.map(fix) } : { ok: false, reason: fix(res.reason) }
}
