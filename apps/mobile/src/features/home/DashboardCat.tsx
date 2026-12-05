import { useFocusEffect, useRouter, type Href } from 'expo-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Chip } from '@/ui/Chip'
import { IconButton } from '@/ui/IconButton'
import { Text } from '@/ui/Text'
import { MeowdrobeMascot, SpeechBubble } from '@/features/mascot/MeowdrobeMascot'
import { lineFor } from '@/features/mascot/messages'
import { MASCOT_STATES, resolveMascotState } from '@/features/mascot/states'
import { TourTarget } from '@/features/tour/TourTarget'

export const DASHBOARD_ACTIONS: { label: string; href: Href }[] = [
  { label: 'Generate an outfit', href: { pathname: '/style', params: { auto: 'random' } } },
  { label: 'What should I wear today?', href: { pathname: '/style', params: { auto: 'today' } } },
  { label: 'Plan my week', href: '/plan' },
  { label: 'Add clothes', href: '/intake/choose' },
  { label: 'Help me pack', href: '/suitcase' },
]

/**
 * Дом кошки на Home: по умолчанию спит на краю карточки «Today».
 * Тап — просыпается (поза R1 #8), затем приветствие и действия. Закрыть или уйти с экрана — снова спит.
 * Панель сама при запуске не открывается.
 */
export function useDashboardCat() {
  const [phase, setPhase] = useState<'asleep' | 'waking' | 'awake'>('asleep')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const sleep = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setPhase('asleep')
  }, [])
  const wake = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    setPhase('waking')
    timer.current = setTimeout(() => setPhase('awake'), MASCOT_STATES.waking.durationMs)
  }, [])
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])
  // Ушли с Home (в генератор, планер и т.д.) — по возвращении кошка снова спит.
  useFocusEffect(useCallback(() => sleep, [sleep]))
  const state = resolveMascotState({ screen: 'dashboard', awake: phase === 'awake', waking: phase === 'waking' })
  return { phase, state, wake, sleep }
}

/** Кошка, сидящая на верхнем крае карточки. */
export function PerchedCat({ cat }: { cat: ReturnType<typeof useDashboardCat> }) {
  return (
    <TourTarget name="cat" style={{ position: 'absolute', right: 6, top: -58 }}>
      <MeowdrobeMascot state={cat.state} size={76} onPress={cat.phase === 'asleep' ? cat.wake : cat.sleep} accessibilityLabel={cat.phase === 'asleep' ? 'Wake the Meowdrobe cat' : 'Let the cat sleep'} />
    </TourTarget>
  )
}

/** Облачко и действия проснувшейся кошки (не большое окно, а ответ под карточкой). */
export function CatActions({ cat }: { cat: ReturnType<typeof useDashboardCat> }) {
  const t = useTheme()
  const router = useRouter()
  if (cat.phase !== 'awake') return null
  const go = (href: Href) => {
    cat.sleep()
    router.push(href)
  }
  return (
    <View testID="cat-actions" style={{ marginTop: t.spacing(3), gap: t.spacing(2) }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing(1) }}>
        <View style={{ flex: 1 }}>
          <SpeechBubble text={lineFor('greeting')!} tail="left" />
        </View>
        <IconButton name="close" label="Close the cat's menu" onPress={cat.sleep} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
        {DASHBOARD_ACTIONS.map((a) => (
          <Chip key={a.label} label={a.label} onPress={() => go(a.href)} />
        ))}
      </View>
      <Pressable accessibilityRole="button" onPress={() => go('/cat')} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
        <Text variant="secondary" style={{ color: t.colors.primary }}>Ask me something else</Text>
      </Pressable>
    </View>
  )
}
