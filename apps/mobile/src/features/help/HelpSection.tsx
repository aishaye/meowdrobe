import { useRouter } from 'expo-router'
import { useEffect, useRef } from 'react'
import { Pressable, View } from 'react-native'
import { HELP_ARTICLES } from '@/lib/assistant/help'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useTour } from '@/features/tour/TourProvider'

export function HelpSection() {
  const t = useTheme()
  const router = useRouter()
  const tour = useTour()
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])
  const replay = () => {
    if (router.canGoBack()) router.back()
    router.replace('/')
    // Повторное нажатие не должно оставлять второй таймер.
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => tour.start(), 300)
  }
  return (
    <Card style={{ gap: t.spacing(3) }}>
      <Text variant="title">Help</Text>
      <Button label="Show the tour again" variant="secondary" onPress={replay} />
      <View style={{ gap: t.spacing(2) }}>
        {HELP_ARTICLES.map((a) => (
          <Pressable key={a.slug} accessibilityRole="button" accessibilityLabel={a.title} onPress={() => router.push({ pathname: '/help/[slug]', params: { slug: a.slug } })} style={{ minHeight: t.touchTarget, justifyContent: 'center' }}>
            <Text variant="body">{a.title}</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  )
}
