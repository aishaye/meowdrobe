import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { useProfile } from '@/features/locations/useLocations'
import { useOutfits } from '@/features/outfits/useOutfits'
import { isoDate } from '@/features/weather/useWeather'

/** План недели: { 'YYYY-MM-DD': outfitId } в profiles.preferences.weekPlan (синхронизируется с аккаунтом). */
export const PLAN_PREF = 'weekPlan'
export type WeekPlan = Record<string, string>

export interface PlanDay {
  date: string
  /** MON, TUE… */
  short: string
  label: string
  isToday: boolean
}

const SHORT = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

/** Понедельник–воскресенье текущей недели. */
export function currentWeek(now = new Date()): PlanDay[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  const today = isoDate(now)
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start)
    d.setDate(start.getDate() + i)
    const date = isoDate(d)
    return { date, short: SHORT[d.getDay()], label: `${LONG[d.getDay()]} ${d.getDate()}`, isToday: date === today }
  })
}

export function parsePlan(value: unknown): WeekPlan {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(Object.entries(value as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === 'string'))
}

/** Сколько дней недели действительно спланировано: только дни, чей аутфит ещё существует. */
export function plannedCount(week: PlanDay[], plan: WeekPlan, outfitIds: Set<string>): number {
  return week.filter((d) => plan[d.date] && outfitIds.has(plan[d.date])).length
}

/** offset: 0 — текущая неделя, 1 — следующая и т.д. (для поездок, спланированных заранее). */
export function useWeekPlan(offset = 0) {
  const profileQ = useProfile()
  const outfitsQ = useOutfits()
  const plan = parsePlan(profileQ.data?.preferences?.[PLAN_PREF])
  const now = new Date()
  const week = currentWeek(offset ? new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset * 7) : now)
  const outfitIds = new Set((outfitsQ.data ?? []).map((o) => o.id))
  const outfitFor = (date: string) => {
    const id = plan[date]
    return id ? (outfitsQ.data ?? []).find((o) => o.id === id) ?? null : null
  }
  return { plan, week, outfitFor, planned: plannedCount(week, plan, outfitIds), ready: profileQ.isSuccess && outfitsQ.isSuccess, outfitsQ, profileQ }
}

export function useSetPlanDay() {
  const { profile } = useRepos()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (v: { date: string; outfitId: string | null }) => {
      // Читаем свежий план: две быстрые правки подряд не затирают друг друга.
      const fresh = parsePlan((await profile.get()).preferences?.[PLAN_PREF])
      const next = { ...fresh }
      if (v.outfitId) next[v.date] = v.outfitId
      else delete next[v.date]
      await profile.updatePreferences({ [PLAN_PREF]: next })
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.profile }),
  })
}
