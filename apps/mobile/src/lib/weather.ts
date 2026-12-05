/**
 * Погода: Open-Meteo (без ключа). Город пользователь выбирает сам, он хранится в profiles.preferences.
 * Если города нет или запрос не удался — данных нет, и приложение ничего не выдумывает.
 */
export type WeatherKind = 'veryCold' | 'cold' | 'rainy' | 'sunny' | 'hot' | 'mild'

export interface City {
  name: string
  country: string | null
  lat: number
  lon: number
}

export interface DayWeather {
  date: string
  tMax: number
  tMin: number
  code: number
  /** Температура для одежды днём, °C. */
  feels: number
  kind: WeatherKind
  label: string
}

const RAIN_CODES = new Set([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99])
const SNOW_CODES = new Set([71, 73, 75, 77, 85, 86])

export function describeCode(code: number): string {
  if (code === 0) return 'Clear'
  if (code <= 2) return 'Mostly clear'
  if (code === 3) return 'Cloudy'
  if (code === 45 || code === 48) return 'Fog'
  if (code >= 51 && code <= 57) return 'Drizzle'
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'Rain'
  if (SNOW_CODES.has(code)) return 'Snow'
  if (code >= 95) return 'Thunderstorm'
  return 'Mixed'
}

export function dayFeels(tMax: number, tMin: number): number {
  return Math.round((tMax * 2 + tMin) / 3)
}

/** Порог: ≤0 очень холодно, осадки, ≤10 холодно, ≥27 жарко, ясно → солнечно, иначе мягко. */
export function classifyWeather(tMax: number, tMin: number, code: number): WeatherKind {
  const feels = dayFeels(tMax, tMin)
  if (feels <= 0) return 'veryCold'
  if (RAIN_CODES.has(code) || SNOW_CODES.has(code)) return 'rainy'
  if (feels <= 10) return 'cold'
  if (tMax >= 27) return 'hot'
  if (code <= 1) return 'sunny'
  return 'mild'
}

type FetchLike = (url: string) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>

export async function searchCities(query: string, fetcher: FetchLike = fetch): Promise<City[]> {
  const q = query.trim()
  if (q.length < 2) return []
  const res = await fetcher(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`)
  if (!res.ok) throw new Error(`City search failed (${res.status})`)
  const body = (await res.json()) as { results?: { name: string; country?: string; latitude: number; longitude: number }[] }
  return (body.results ?? []).map((r) => ({ name: r.name, country: r.country ?? null, lat: r.latitude, lon: r.longitude }))
}

export async function fetchForecast(city: City, fetcher: FetchLike = fetch): Promise<DayWeather[]> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=14`
  const res = await fetcher(url)
  if (!res.ok) throw new Error(`Weather is unavailable right now (${res.status})`)
  const body = (await res.json()) as { daily?: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] } }
  const d = body.daily
  if (!d) throw new Error('Weather is unavailable right now')
  return d.time.map((date, i) => {
    const tMax = Math.round(d.temperature_2m_max[i])
    const tMin = Math.round(d.temperature_2m_min[i])
    const code = d.weather_code[i]
    return { date, tMax, tMin, code, feels: dayFeels(tMax, tMin), kind: classifyWeather(tMax, tMin, code), label: describeCode(code) }
  })
}

export function parseCity(value: unknown): City | null {
  if (!value || typeof value !== 'object') return null
  const v = value as Record<string, unknown>
  if (typeof v.name !== 'string' || typeof v.lat !== 'number' || typeof v.lon !== 'number') return null
  return { name: v.name, country: typeof v.country === 'string' ? v.country : null, lat: v.lat, lon: v.lon }
}
