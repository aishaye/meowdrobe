import { useRouter } from 'expo-router'
import { Pressable, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useItems } from '@/features/closet/useItems'
import { OutfitCollage } from '@/features/outfits/OutfitCollage'
import { useWeekPlan } from '@/features/plan/useWeekPlan'
import { isoDate, useWeather } from '@/features/weather/useWeather'
import { CatActions, PerchedCat, type useDashboardCat } from './DashboardCat'

/** Погода дня + образ дня. Кошка спит на верхнем крае карточки. */
export function TodayCard({ cat }: { cat: ReturnType<typeof useDashboardCat> }) {
  const t = useTheme()
  const router = useRouter()
  const weather = useWeather()
  const { outfitFor } = useWeekPlan()
  const { data: items = [] } = useItems()
  const today = isoDate(new Date())
  const outfit = outfitFor(today)
  const w = weather.today

  return (
    <View style={{ marginTop: t.spacing(14) }}>
      <Card style={{ gap: t.spacing(3) }}>
        <Text variant="label">{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}</Text>
        {weather.status === 'ready' && w ? (
          <View testID="today-weather">
            <Text variant="title">{`${w.feels}° · ${w.label}`}</Text>
            <Text variant="secondary">{`${weather.city?.name}: ${w.tMin}° to ${w.tMax}°`}</Text>
          </View>
        ) : weather.status === 'loading' ? (
          <Text variant="secondary">Checking the forecast…</Text>
        ) : weather.status === 'error' ? (
          <Pressable accessibilityRole="button" onPress={() => void weather.refetch()}>
            <Text variant="secondary">Weather is unavailable right now. Tap to retry.</Text>
          </Pressable>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Set your city for weather" onPress={() => router.push('/weather-city')}>
            <Text variant="secondary" style={{ color: t.colors.primary }}>Set your city to see the weather</Text>
          </Pressable>
        )}
        <View style={{ height: 1, backgroundColor: t.colors.border }} />
        <Text variant="label">{"Today's outfit"}</Text>
        {outfit ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Today's outfit: ${outfit.name}`} onPress={() => router.push({ pathname: '/plan/outfit/[id]', params: { id: outfit.id } })}>
            <View style={{ flexDirection: 'row', gap: t.spacing(3), alignItems: 'center' }}>
              <OutfitCollage itemIds={outfit.itemIds} items={items} width={120} />
              <Text variant="body" style={{ flex: 1 }}>{outfit.name}</Text>
            </View>
          </Pressable>
        ) : (
          <View style={{ gap: t.spacing(2) }}>
            <Text variant="secondary">Nothing planned for today.</Text>
            <Button label="What should I wear today?" variant="secondary" onPress={() => router.push({ pathname: '/style', params: { auto: 'today' } })} />
          </View>
        )}
      </Card>
      <PerchedCat cat={cat} />
      <CatActions cat={cat} />
    </View>
  )
}
