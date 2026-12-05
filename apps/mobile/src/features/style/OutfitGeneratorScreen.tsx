import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import type { Item } from '@/data/types'
import { describeError } from '@/lib/errors'
import { SILHOUETTES, type Silhouette } from '@/lib/item-traits'
import { generateOutfit } from '@/lib/outfit-generator'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { useRepos } from '@/data/DataProvider'
import { useItems } from '@/features/closet/useItems'
import { itemTitle } from '@/features/closet/ItemCard'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { OUTFIT_PROCESSING, OUTFIT_REJECTED, OUTFIT_SAVED, OUTFIT_SUCCESS, lineFor } from '@/features/mascot/messages'
import { resolveMascotState } from '@/features/mascot/states'
import { useMascotReaction } from '@/features/mascot/useMascotReaction'
import { OutfitCollage } from '@/features/outfits/OutfitCollage'
import { useCreateOutfit } from '@/features/outfits/useOutfits'
import { useSetPlanDay, useWeekPlan } from '@/features/plan/useWeekPlan'
import { isoDate, useWeather } from '@/features/weather/useWeather'

type Mode = 'weather' | 'random'
interface Look { itemIds: string[]; key: string; notes: string[]; mode: Mode; savedId: string | null; plannedFor: string | null }

function first(v: string | string[] | undefined) {
  return Array.isArray(v) ? v[0] : v
}

/** Outfit Generator + Randomizer: работает с любыми вещами шкафа, включая Starter Wardrobe. */
export function OutfitGeneratorScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { width } = useWindowDimensions()
  const params = useLocalSearchParams<{ auto?: string; day?: string }>()
  const auto = first(params.auto)
  const dayParam = first(params.day) ?? null
  const itemsQ = useItems()
  const weather = useWeather()
  const { week } = useWeekPlan()
  const createOutfit = useCreateOutfit()
  const setPlanDay = useSetPlanDay()
  const { newId } = useRepos()
  const { reaction, reactionMessage, react, clear } = useMascotReaction()
  const [silhouette, setSilhouette] = useState<Exclude<Silhouette, 'none'> | 'any'>('any')
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [look, setLook] = useState<Look | null>(null)
  const rejected = useRef<string[]>([])
  const seq = useRef(0)

  const targetDate = dayParam ?? isoDate(new Date())
  const dayWeather = weather.byDate(targetDate)
  const items = itemsQ.data ?? []

  const run = async (mode: Mode) => {
    if (processing) return
    clear()
    setError(null)
    setProcessing(true)
    try {
      // Настоящая работа: свежие вещи и (для погоды) прогноз, затем подбор.
      const [fresh] = await Promise.all([itemsQ.refetch(), mode === 'weather' && weather.city && !weather.days.length ? weather.refetch() : Promise.resolve()])
      if (fresh.error) throw fresh.error
      const w = weather.byDate(targetDate)
      const res = generateOutfit({ items: fresh.data ?? [], mode, tempC: mode === 'weather' && w ? w.feels : null, weather: mode === 'weather' && w ? w.kind : null, silhouette, avoid: rejected.current })
      if (!res.ok) {
        setLook(null)
        setError(res.reason)
        return
      }
      setLook({ itemIds: res.itemIds, key: res.key, notes: res.notes, mode, savedId: null, plannedFor: null })
      react('success', OUTFIT_SUCCESS[seq.current++ % OUTFIT_SUCCESS.length])
    } catch (e) {
      setError(describeError(e))
    } finally {
      setProcessing(false)
    }
  }

  // Запуск из кошки на Home: «What should I wear today?» / «Generate an outfit».
  const autoRan = useRef<string | null>(null)
  useEffect(() => {
    if (!auto || autoRan.current === auto || itemsQ.isPending || (auto === 'today' && weather.status === 'loading')) return
    autoRan.current = auto
    void run(auto === 'today' ? 'weather' : 'random')
    router.setParams({ auto: undefined })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, itemsQ.isPending, weather.status])

  const reject = () => {
    if (!look) return
    rejected.current = [...rejected.current, look.key]
    setLook(null)
    react('curious', OUTFIT_REJECTED)
  }

  const save = (planDate: string | null) => {
    if (!look) return
    const name = planDate ? `${week.find((d) => d.date === planDate)?.label ?? planDate} look` : `Look · ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`
    const persist = (outfitId: string) => {
      if (!planDate) {
        setLook((l) => (l ? { ...l, savedId: outfitId } : l))
        react('celebrating', OUTFIT_SAVED)
        return
      }
      setPlanDay.mutate(
        { date: planDate, outfitId },
        {
          onSuccess: () => {
            setLook((l) => (l ? { ...l, savedId: outfitId, plannedFor: planDate } : l))
            react('celebrating', OUTFIT_SAVED)
            toast.show({ message: `Planned for ${week.find((d) => d.date === planDate)?.label ?? planDate}.`, mascot: 'books' })
            if (dayParam) router.replace('/plan')
          },
          onError: (e) => setError(describeError(e)),
        },
      )
    }
    if (look.savedId) return persist(look.savedId)
    createOutfit.mutate({ id: newId(), input: { name, notes: null, itemIds: look.itemIds } }, { onSuccess: (o) => persist(o.id), onError: (e) => setError(describeError(e)) })
  }

  const ctxWeather = dayWeather && weather.status === 'ready' ? dayWeather.kind : null
  const state = resolveMascotState({ screen: 'generator', error: !!error, processing: processing ? 'outfit' : null, reaction, weather: ctxWeather })
  const message = error ?? (processing ? OUTFIT_PROCESSING[seq.current % OUTFIT_PROCESSING.length] : reactionMessage ?? lineFor(state))
  const busy = processing || createOutfit.isPending || setPlanDay.isPending
  const collageW = Math.min(width - t.spacing(8), 420)

  return (
    <Screen>
      <Text variant="label">Style</Text>
      <Text variant="display" style={{ marginTop: t.spacing(1) }}>{dayParam ? `A look for ${week.find((d) => d.date === dayParam)?.label ?? dayParam}` : 'Outfit generator'}</Text>
      <MeowdrobeMascot state={state} context={{ processing: processing ? 'outfit' : null }} size={look ? 64 : 88} message={message} style={{ marginTop: t.spacing(3) }} />

      <Card style={{ marginTop: t.spacing(4), gap: t.spacing(1) }}>
        <Text variant="label">{dayParam ? 'Forecast for that day' : 'Weather'}</Text>
        {weather.status === 'ready' && dayWeather ? (
          <Text variant="body">{`${weather.city?.name}: ${dayWeather.feels}° · ${dayWeather.label} (${dayWeather.tMin}° to ${dayWeather.tMax}°)`}</Text>
        ) : weather.status === 'no-city' ? (
          <Button label="Set your city for weather-aware looks" variant="ghost" onPress={() => router.push('/weather-city')} />
        ) : weather.status === 'loading' ? (
          <Text variant="secondary">Checking the forecast…</Text>
        ) : (
          <Text variant="secondary">{weather.status === 'ready' ? 'No forecast for that day yet.' : 'Weather is unavailable right now. Looks will ignore the weather.'}</Text>
        )}
      </Card>

      <Text variant="label" style={{ marginTop: t.spacing(4) }}>Silhouette</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2), marginTop: t.spacing(2) }} accessibilityLabel="Silhouette filter">
        <Chip label="Any" selected={silhouette === 'any'} onPress={() => setSilhouette('any')} />
        {SILHOUETTES.map((s) => (
          <Chip key={s.value} label={s.label} selected={silhouette === s.value} onPress={() => setSilhouette(s.value)} />
        ))}
      </ScrollView>

      <View style={{ flexDirection: 'row', gap: t.spacing(2), marginTop: t.spacing(4) }}>
        <Button label="Generate outfit" onPress={() => void run('weather')} loading={processing} disabled={busy} style={{ flex: 1 }} testID="generate" />
        <Button label="Randomize" variant="secondary" onPress={() => void run('random')} disabled={busy} style={{ flex: 1 }} testID="randomize" />
      </View>

      {error && items.length === 0 && !itemsQ.isPending ? (
        <View style={{ marginTop: t.spacing(3), gap: t.spacing(2) }}>
          <Button label="Pick from the Starter Wardrobe" variant="secondary" onPress={() => router.push('/starter-wardrobe')} />
          <Button label="Add your clothes" variant="ghost" onPress={() => router.push('/intake/choose')} />
        </View>
      ) : null}

      {look ? (
        <View testID="generated-look" style={{ marginTop: t.spacing(5), gap: t.spacing(3) }}>
          <Text variant="title">{look.mode === 'random' ? 'Random look' : 'Your look'}</Text>
          <View style={{ alignItems: 'center' }}>
            <OutfitCollage itemIds={look.itemIds} items={items} width={collageW} />
          </View>
          <Text variant="secondary">{look.itemIds.map((id) => items.find((i) => i.id === id)).filter((i): i is Item => !!i).map(itemTitle).join(' · ')}</Text>
          {look.notes.map((n) => (
            <Text key={n} variant="secondary">{n}</Text>
          ))}
          {look.plannedFor ? (
            <Text variant="body">{`Planned for ${week.find((d) => d.date === look.plannedFor)?.label ?? look.plannedFor}.`}</Text>
          ) : (
            <>
              <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
                <Button label="Not the vibe" variant="ghost" onPress={reject} disabled={busy} style={{ flex: 1 }} testID="reject" />
                {dayParam ? (
                  <Button label="Plan it for that day" onPress={() => save(dayParam)} loading={busy} style={{ flex: 1 }} testID="plan-day" />
                ) : (
                  <Button label={look.savedId ? 'Saved' : 'Save outfit'} onPress={() => save(null)} disabled={!!look.savedId || busy} loading={createOutfit.isPending} style={{ flex: 1 }} testID="save-look" />
                )}
              </View>
              {!dayParam ? (
                <View style={{ gap: t.spacing(2) }}>
                  <Text variant="label">Add to a day this week</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
                    {week.map((d) => (
                      <Chip key={d.date} label={d.isToday ? `Today` : d.short} onPress={() => save(d.date)} testID={`plan-${d.short}`} />
                    ))}
                  </ScrollView>
                </View>
              ) : null}
            </>
          )}
        </View>
      ) : null}
    </Screen>
  )
}

