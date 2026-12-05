import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { getFlag, setFlag } from '@/data/local-flags'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useItems } from '@/features/closet/useItems'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { planningLine } from '@/features/mascot/messages'
import { resolveMascotState } from '@/features/mascot/states'
import { useMascotReaction } from '@/features/mascot/useMascotReaction'
import { OutfitCollage } from '@/features/outfits/OutfitCollage'
import { useWeather } from '@/features/weather/useWeather'
import { rangeLabel, shortDate } from '@/lib/trip-plan'
import { useSetPlanDay, useWeekPlan } from './useWeekPlan'

/** Weekly Planner: образ на каждый день недели + прогноз. Прогресс считается только по сохранённым дням. */
export function WeekPlannerScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const [offset, setOffset] = useState(0)
  const { week, outfitFor, planned, ready, outfitsQ } = useWeekPlan(offset)
  const title = offset === 0 ? 'This week' : offset === 1 ? 'Next week' : `Week of ${shortDate(week[0].date).slice(4)}`
  const { data: items = [] } = useItems()
  const weather = useWeather()
  const setDay = useSetPlanDay()
  const { reaction, reactionMessage, react } = useMascotReaction()
  const [choosingFor, setChoosingFor] = useState<string | null>(null)
  const outfits = outfitsQ.data ?? []

  // Полная неделя — короткий праздник один раз за неделю (флаг на устройстве).
  const weekKey = `planner.celebrated.${week[0].date}`
  useEffect(() => {
    if (!ready || planned < 7) return
    void getFlag(weekKey).then((done) => {
      if (done) return
      void setFlag(weekKey, true)
      react('celebrating', planningLine(7))
    })
  }, [planned, ready, weekKey, react])
  useFocusEffect(useCallback(() => () => setChoosingFor(null), []))

  const assign = (date: string, outfitId: string | null) =>
    setDay.mutate({ date, outfitId }, { onSuccess: () => setChoosingFor(null), onError: (e) => toast.show({ message: describeError(e), mascot: 'confused' }) })

  const state = resolveMascotState({ screen: 'planner', reaction })
  const message = reactionMessage ?? (ready ? planningLine(planned) : null)

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="label">Plan</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: t.spacing(1) }}>
            <Text variant="display">{title}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row' }}>
          <IconButton name="briefcase-outline" label="Suitcase mode" onPress={() => router.push('/suitcase')} />
          <IconButton name="partly-sunny-outline" label="Weather city" onPress={() => router.push('/weather-city')} />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: t.spacing(2) }}>
        <IconButton name="chevron-back" label="Previous week" disabled={offset === 0} onPress={() => setOffset((o) => Math.max(0, o - 1))} testID="week-prev" />
        <Text variant="secondary">{rangeLabel(week.map((d) => d.date))}</Text>
        <IconButton name="chevron-forward" label="Next week" disabled={offset >= 8} onPress={() => setOffset((o) => o + 1)} testID="week-next" />
      </View>
      <MeowdrobeMascot state={state} size={64} message={message} style={{ marginTop: t.spacing(3) }} />
      <Text variant="label" testID="planned-count" style={{ marginTop: t.spacing(2) }}>{`${planned} of 7 days planned`}</Text>
      {weather.status === 'no-city' ? (
        <Pressable accessibilityRole="button" onPress={() => router.push('/weather-city')} style={{ marginTop: t.spacing(1) }}>
          <Text variant="secondary" style={{ color: t.colors.primary }}>Set your city to see each day's forecast</Text>
        </Pressable>
      ) : null}

      <View style={{ marginTop: t.spacing(4), gap: t.spacing(3) }}>
        {week.map((d) => {
          const outfit = outfitFor(d.date)
          const w = weather.byDate(d.date)
          return (
            <Card key={d.date} testID={`day-${d.short}`} style={{ gap: t.spacing(2), borderColor: d.isToday ? t.colors.primary : t.colors.border }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="title">{d.isToday ? `Today · ${d.label}` : d.label}</Text>
                {w ? <Text variant="secondary">{`${w.feels}° ${w.label}`}</Text> : null}
              </View>
              {outfit ? (
                <>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Outfit for ${d.label}: ${outfit.name}`} onPress={() => router.push({ pathname: '/plan/outfit/[id]', params: { id: outfit.id } })}>
                    <View style={{ flexDirection: 'row', gap: t.spacing(3), alignItems: 'center' }}>
                      <OutfitCollage itemIds={outfit.itemIds} items={items} width={96} />
                      <Text variant="body" style={{ flex: 1 }}>{outfit.name}</Text>
                    </View>
                  </Pressable>
                  <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
                    <Button label="Change" variant="ghost" onPress={() => setChoosingFor(choosingFor === d.date ? null : d.date)} style={{ flex: 1 }} />
                    <Button label="Clear" variant="ghost" onPress={() => assign(d.date, null)} disabled={setDay.isPending} style={{ flex: 1 }} />
                  </View>
                </>
              ) : (
                <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
                  <Button label="Generate" variant="secondary" onPress={() => router.push({ pathname: '/style', params: { day: d.date } })} style={{ flex: 1 }} testID={`generate-${d.short}`} />
                  <Button label="Saved outfits" variant="ghost" onPress={() => setChoosingFor(choosingFor === d.date ? null : d.date)} disabled={outfits.length === 0} style={{ flex: 1 }} />
                </View>
              )}
              {choosingFor === d.date ? (
                <View style={{ gap: t.spacing(2) }}>
                  {outfits.map((o) => (
                    <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={`Use ${o.name}`} onPress={() => assign(d.date, o.id)} style={{ padding: t.spacing(2), borderRadius: t.radius.field, backgroundColor: t.colors.primarySoft }}>
                      <Text variant="body">{o.name.trim() || `${o.itemIds.length} items`}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </Card>
          )
        })}
      </View>
      <Button label="All saved outfits" variant="ghost" onPress={() => router.push('/plan/outfits')} style={{ marginTop: t.spacing(4) }} />
    </Screen>
  )
}
