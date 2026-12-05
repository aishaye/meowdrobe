import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useWindowDimensions, View } from 'react-native'
import type { Item } from '@/data/types'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { describeError } from '@/lib/errors'
import { generateOneDay, planTrip, shortDate, type TripDay } from '@/lib/trip-plan'
import type { DayWeather } from '@/lib/weather'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { OutfitCollage } from '@/features/outfits/OutfitCollage'
import { useOutfits } from '@/features/outfits/useOutfits'
import { parsePlan, PLAN_PREF } from '@/features/plan/useWeekPlan'

/**
 * Образы на каждый день поездки из вещей в чемодане. Черновики живут на экране,
 * «Save to my planner» сохраняет их как образы и ставит в план по датам.
 */
export function TripOutfits({ packed, allItems, dates, forecast, planned, onError }: { packed: Item[]; allItems: Item[]; dates: string[]; forecast: DayWeather[]; planned: Record<string, string>; onError: (msg: string | null) => void }) {
  const t = useTheme()
  const { width } = useWindowDimensions()
  const toast = useToast()
  const qc = useQueryClient()
  const { outfits, profile, newId } = useRepos()
  const outfitsQ = useOutfits()
  const [drafts, setDrafts] = useState<TripDay[] | null>(null)

  // Черновики от старых дат не показываем: поменяли даты — генерируем заново.
  const live = drafts && drafts.length === dates.length && drafts.every((d, i) => d.date === dates[i]) ? drafts : null
  const savedFor = (date: string) => {
    const id = planned[date]
    return id ? (outfitsQ.data ?? []).find((o) => o.id === id) ?? null : null
  }
  const savedCount = dates.filter((d) => savedFor(d)).length

  const randomizeAll = () => {
    onError(null)
    setDrafts(planTrip({ packed, dates, forecast }))
  }
  const shuffleDay = (date: string) => {
    if (!live) return
    const others = live.filter((d) => d.date !== date && d.result.ok).map((d) => (d.result.ok ? d.result.key : ''))
    const current = live.find((d) => d.date === date)
    const avoid = [...others, ...(current?.result.ok ? [current.result.key] : [])]
    setDrafts(live.map((d) => (d.date === date ? { ...d, result: generateOneDay({ packed, weather: d.weather, avoid }) } : d)))
  }

  const save = useMutation({
    mutationFn: async (days: TripDay[]) => {
      const next = parsePlan((await profile.get()).preferences?.[PLAN_PREF])
      for (const d of days) {
        if (!d.result.ok) continue
        const o = await outfits.create({ name: `Trip · ${shortDate(d.date)}`, notes: null, itemIds: d.result.itemIds }, newId())
        next[d.date] = o.id
      }
      await profile.updatePreferences({ [PLAN_PREF]: next })
      return days.filter((d) => d.result.ok).length
    },
    onSuccess: (n) => {
      qc.invalidateQueries({ queryKey: qk.profile })
      qc.invalidateQueries({ queryKey: qk.outfits })
      setDrafts(null)
      toast.show({ message: `${n} ${n === 1 ? 'day' : 'days'} planned. They're in your planner.`, mascot: 'books' })
    },
    onError: (e) => onError(describeError(e)),
  })

  const collageW = Math.min((width - t.spacing(8)) * 0.42, 170)
  const okCount = live?.filter((d) => d.result.ok).length ?? 0

  return (
    <View style={{ marginTop: t.spacing(5), gap: t.spacing(3) }} testID="trip-outfits">
      <Text variant="title">Outfits for the trip</Text>
      <Text variant="secondary">
        {live
          ? 'Made only from what is in the suitcase. Shuffle any day you don\'t like.'
          : savedCount
            ? `${savedCount} of ${dates.length} days planned.`
            : 'One look per day, made only from what is in the suitcase.'}
      </Text>

      {dates.map((date) => {
        const draft = live?.find((d) => d.date === date) ?? null
        const saved = savedFor(date)
        const weather = forecast.find((d) => d.date === date) ?? null
        const ids = draft?.result.ok ? draft.result.itemIds : !draft && saved ? saved.itemIds : null
        return (
          <Card key={date} style={{ flexDirection: 'row', gap: t.spacing(3), alignItems: 'flex-start' }} testID={`trip-day-${date}`}>
            <View style={{ flex: 1, gap: t.spacing(1) }}>
              <Text variant="label">{shortDate(date)}</Text>
              <Text variant="secondary">{weather ? `${weather.tMin}° to ${weather.tMax}°, ${weather.label.toLowerCase()}` : 'No forecast for this day yet.'}</Text>
              {draft && !draft.result.ok ? <Text variant="body">{draft.result.reason}</Text> : null}
              {!draft && !saved ? <Text variant="secondary">Not planned.</Text> : null}
              {!draft && saved ? <Text variant="secondary">In your planner.</Text> : null}
              {draft ? <Button label="Shuffle" variant="ghost" onPress={() => shuffleDay(date)} testID={`trip-shuffle-${date}`} /> : null}
            </View>
            {ids ? <OutfitCollage itemIds={ids} items={allItems} width={collageW} /> : null}
          </Card>
        )
      })}

      {live ? (
        <>
          <Button label={okCount ? `Save ${okCount} ${okCount === 1 ? 'day' : 'days'} to my planner` : 'Nothing to save yet'} disabled={!okCount} loading={save.isPending} onPress={() => save.mutate(live)} testID="trip-save" />
          <Button label="Shuffle all days" variant="ghost" onPress={randomizeAll} />
        </>
      ) : (
        <Button label={savedCount ? 'Randomize the trip again' : 'Randomize trip outfits'} onPress={randomizeAll} disabled={!packed.length} testID="trip-randomize" />
      )}
    </View>
  )
}

