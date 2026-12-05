import { useEffect } from 'react'
import { Platform, Pressable, View, useWindowDimensions } from 'react-native'
import { FullWindowOverlay } from 'react-native-screens'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TOUR_STEPS, tourProgress } from '@/lib/tour'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useTour } from './TourProvider'

const DIM = 'rgba(0,0,0,0.55)'
const PAD = 6

function Host({ children }: { children: React.ReactNode }) {
  if (Platform.OS === 'ios' && typeof FullWindowOverlay === 'function') return <FullWindowOverlay>{children}</FullWindowOverlay>
  return <>{children}</>
}

/** Затемнение с вырезом под цель шага и карточка подсказки. Тап мимо карточки закрывает тур. */
export function TourOverlay() {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const { width: W, height: H } = useWindowDimensions()
  const tour = useTour()
  const { active, measure, paused } = tour
  useEffect(() => {
    if (active === null || paused) return
    const key = TOUR_STEPS[active].key
    measure(key)
    const id = setTimeout(() => measure(key), 250)
    return () => clearTimeout(id)
  }, [active, measure, paused])
  if (tour.active === null || paused) return null
  const step = TOUR_STEPS[tour.active]
  const rect = tour.getTarget(step.key)
  const last = tour.active === TOUR_STEPS.length - 1
  const cut = rect ? { x: rect.x - PAD, y: rect.y - PAD, w: rect.width + PAD * 2, h: rect.height + PAD * 2 } : null
  const cardAbove = cut ? cut.y > H / 2 : false
  return (
    <Host>
      <View style={{ position: 'absolute', left: 0, top: 0, width: W, height: H }} pointerEvents="box-none" accessibilityViewIsModal>
        {cut ? (
          <>
            <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: 0, top: 0, width: W, height: cut.y, backgroundColor: DIM }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: 0, top: cut.y + cut.h, width: W, height: H - cut.y - cut.h, backgroundColor: DIM }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: 0, top: cut.y, width: cut.x, height: cut.h, backgroundColor: DIM }} />
            <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: cut.x + cut.w, top: cut.y, width: W - cut.x - cut.w, height: cut.h, backgroundColor: DIM }} />
            <View testID="tour-highlight" pointerEvents="none" style={{ position: 'absolute', left: cut.x, top: cut.y, width: cut.w, height: cut.h, borderRadius: t.radius.card, borderWidth: 2, borderColor: t.colors.primary }} />
          </>
        ) : (
          <Pressable accessibilityRole="button" accessibilityLabel="Close the tour" onPress={tour.skip} style={{ position: 'absolute', left: 0, top: 0, width: W, height: H, backgroundColor: DIM }} />
        )}
        <View style={{ position: 'absolute', left: t.spacing(4), right: t.spacing(4), ...(cardAbove ? { top: insets.top + t.spacing(10) } : { bottom: insets.bottom + t.spacing(24) }) }}>
          <Card style={{ gap: t.spacing(3) }}>
            <Text variant="label">{tourProgress(tour.active)}</Text>
            <Text variant="title">{step.title}</Text>
            <Text variant="body">{step.text}</Text>
            <View style={{ flexDirection: 'row', gap: t.spacing(2) }}>
              <Button label="Skip" variant="ghost" onPress={tour.skip} style={{ flex: 1 }} />
              <Button label={last ? 'Done' : 'Next'} onPress={tour.next} style={{ flex: 1 }} />
            </View>
          </Card>
        </View>
      </View>
    </Host>
  )
}
