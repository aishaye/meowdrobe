import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { fetchForecast, parseCity, type City, type DayWeather } from '@/lib/weather'
import { useProfile } from '@/features/locations/useLocations'

export const CITY_PREF = 'weatherCity'
const THIRTY_MIN = 30 * 60 * 1000

export function isoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function useForecast(city: City | null) {
  return useQuery({
    queryKey: city ? qk.forecast(city.lat, city.lon) : ['forecast', 'none'],
    queryFn: () => fetchForecast(city!),
    enabled: city !== null,
    staleTime: THIRTY_MIN,
    retry: 1,
  })
}

/** Город из настроек и прогноз по нему. Без города данных нет: `status: 'no-city'`. */
export function useWeather() {
  const profileQ = useProfile()
  const city = parseCity(profileQ.data?.preferences?.[CITY_PREF])
  const forecastQ = useForecast(city)
  const days = forecastQ.data ?? []
  const byDate = (date: string): DayWeather | null => days.find((d) => d.date === date) ?? null
  const status: 'no-city' | 'loading' | 'error' | 'ready' = !city ? 'no-city' : forecastQ.isPending ? 'loading' : forecastQ.isError ? 'error' : 'ready'
  return { city, days, today: byDate(isoDate(new Date())), byDate, status, refetch: forecastQ.refetch, query: forecastQ }
}

export function useSetCity() {
  const { profile } = useRepos()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (city: City | null) => profile.updatePreferences({ [CITY_PREF]: city }),
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.profile }),
  })
}
