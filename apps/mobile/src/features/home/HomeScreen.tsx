import { useIsFocused, useRouter } from 'expo-router'
import { useEffect, useRef, type ComponentRef } from 'react'
import { ScrollView, View } from 'react-native'
import { countByLocation, sortItems } from '@/lib/closet-query'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { IconButton } from '@/ui/IconButton'
import { ListState, listStatus } from '@/ui/ListState'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { lineFor } from '@/features/mascot/messages'
import { TodayCard } from './TodayCard'
import { useDashboardCat } from './DashboardCat'
import { ItemCard } from '@/features/closet/ItemCard'
import { ACCOUNT_REMINDER_THRESHOLD, useAccount } from '@/features/account/useAccount'
import { useItems } from '@/features/closet/useItems'
import { useSignedUrls } from '@/features/closet/useSignedUrls'
import { TOUR_STEPS } from '@/lib/tour'
import { useTour } from '@/features/tour/TourProvider'
import { useLocations, useProfile, useSetCurrentLocation } from '@/features/locations/useLocations'

/** Сколько Home должен простоять на экране, прежде чем стартует тур (за это время успевают открыться листы). */
export const TOUR_SETTLE_MS = 700

export function HomeScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const itemsQ = useItems()
  const locationsQ = useLocations()
  const profileQ = useProfile()
  const setCurrent = useSetCurrentLocation()
  const tour = useTour()
  const { isAnonymous } = useAccount()
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null)
  const cat = useDashboardCat()
  // Тур идёт только поверх видимого Home с вещами: ни поверх листа (Add clothes, проверка вещи),
  // ни на пустом шкафу. Старт — после короткой паузы, когда Home устоялся на экране; если сверху открылся
  // лист или другой экран, тур встаёт на паузу и продолжается, когда Home снова виден.
  const focused = useIsFocused()
  const hasItems = (itemsQ.data?.length ?? 0) > 0
  const homeVisible = focused && hasItems && !itemsQ.isFetching
  const { start: startTour, setPaused: setTourPaused, active: tourActive, shownThisSession } = tour
  const needsTour = profileQ.data?.onboardingCompletedAt === null
  useEffect(() => {
    setTourPaused(tourActive !== null && !focused)
  }, [focused, tourActive, setTourPaused])
  useEffect(() => {
    if (!homeVisible || !needsTour || shownThisSession || tourActive !== null) return
    const id = setTimeout(startTour, TOUR_SETTLE_MS)
    return () => clearTimeout(id)
  }, [homeVisible, needsTour, shownThisSession, tourActive, startTour])
  useEffect(() => {
    if (tour.active === TOUR_STEPS.length - 1) scrollRef.current?.scrollToEnd({ animated: false })
  }, [tour.active])

  const items = itemsQ.data ?? []
  const locations = locationsQ.data ?? []
  const counts = countByLocation(items)
  const currentId = profileQ.data?.currentLocationId ?? null
  const here = currentId ? counts.byLocation[currentId] ?? 0 : null
  const recent = sortItems(items).slice(0, 4)
  const coverPaths = recent.flatMap((i) => (i.images[0] ? [i.images[0].storagePath] : []))
  const urls = useSignedUrls(coverPaths)
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

  return (
    <Screen scrollRef={scrollRef}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <View>
          <Text variant="label">meowdrobe</Text>
          <Text variant="display" style={{ marginTop: t.spacing(1) }}>Your wardrobe</Text>
        </View>
        <IconButton name="settings-outline" label="Settings" onPress={() => router.push('/settings')} />
      </View>

      <TodayCard cat={cat} />

      {locations.length > 0 ? (
        <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
          <Text variant="label">Current place</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
            {locations.map((l) => (
              <Chip key={l.id} label={l.name} selected={currentId === l.id} onPress={() => setCurrent.mutate(l.id, { onError: (e) => toast.show({ message: describeError(e) }) })} />
            ))}
          </ScrollView>
        </View>
      ) : null}

      <View style={{ marginTop: t.spacing(6) }}>
        <ListState
          status={listStatus(itemsQ, items.length)}
          error={itemsQ.error ? describeError(itemsQ.error) : null}
          onRetry={() => itemsQ.refetch()}
          empty={
            <View testID="empty-wardrobe" style={{ alignItems: 'center', gap: t.spacing(3), paddingVertical: t.spacing(4) }}>
              <MeowdrobeMascot state="organizing" size={150} />
              <Text variant="title" style={{ textAlign: 'center' }}>{lineFor('organizing')}</Text>
              <Button label="Add your clothes" onPress={() => router.push('/intake/choose')} style={{ alignSelf: 'stretch' }} />
              <Button label="Explore Starter Wardrobe" variant="secondary" onPress={() => router.push('/starter-wardrobe')} style={{ alignSelf: 'stretch' }} />
            </View>
          }
        >
          <Card style={{ gap: t.spacing(1) }}>
            <Text variant="title">{`${plural(counts.total, 'item', 'items')} in ${plural(locations.length, 'place', 'places')}`}</Text>
            {here !== null ? <Text variant="secondary">{`${plural(here, 'item', 'items')} here`}</Text> : null}
            {counts.unplaced > 0 ? <Text variant="secondary">{`${plural(counts.unplaced, 'item', 'items')} without a place`}</Text> : null}
          </Card>
          {isAnonymous && counts.total >= ACCOUNT_REMINDER_THRESHOLD ? (
            <Card style={{ marginTop: t.spacing(3), gap: t.spacing(2) }}>
              <Text variant="body">Your wardrobe lives only on this phone for now.</Text>
              <Button label="Save your wardrobe to an account" variant="secondary" onPress={() => router.push('/settings')} />
            </Card>
          ) : null}
          <Button label="Add clothes" onPress={() => router.push('/intake/choose')} style={{ marginTop: t.spacing(3) }} />
          <Text variant="title" style={{ marginTop: t.spacing(6) }}>Recent</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(3), marginTop: t.spacing(3) }}>
            {recent.map((item) => (
              <View key={item.id} style={{ width: '47%' }}>
                <ItemCard item={item} coverUri={item.images[0] ? urls[item.images[0].storagePath] : undefined} onPress={() => router.push({ pathname: '/closet/item/[id]', params: { id: item.id } })} />
              </View>
            ))}
          </View>
        </ListState>
      </View>

    </Screen>
  )
}
