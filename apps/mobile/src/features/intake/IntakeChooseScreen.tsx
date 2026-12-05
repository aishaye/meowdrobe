import { Ionicons } from '@expo/vector-icons'
import { Pressable, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { BATCH_LIMIT, useStartIntake } from './useStartIntake'
import { useRouter } from 'expo-router'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import { PHOTO_PROCESSING, lineFor } from '@/features/mascot/messages'
import { resolveMascotState } from '@/features/mascot/states'

type IconName = keyof typeof Ionicons.glyphMap

export function IntakeChooseScreen() {
  const t = useTheme()
  const start = useStartIntake()
  const busy = start.busy
  const router = useRouter()
  // Пока выбирается и готовится фото — работа идёт по-настоящему (камера/галерея и сжатие).
  const photoBusy = busy !== null && busy !== 'manual'
  const state = resolveMascotState({ screen: 'intake', processing: photoBusy ? 'photo' : null })

  const options: { key: string; icon: IconName; title: string; hint: string; onPress: () => void }[] = [
    { key: 'camera', icon: 'camera-outline', title: 'Take a photo', hint: 'One item, straight from the camera', onPress: () => void start.takePhoto() },
    { key: 'gallery', icon: 'image-outline', title: 'Choose from photos', hint: 'One item from your library', onPress: () => void start.pickOne() },
    { key: 'snapshot', icon: 'albums-outline', title: 'Capture several together', hint: 'A shelf, a drawer or a suitcase in one photo', onPress: () => void start.snapshot() },
    { key: 'batch', icon: 'images-outline', title: 'Add several photos', hint: `Up to ${BATCH_LIMIT} photos, one card each`, onPress: () => void start.batch() },
    { key: 'manual', icon: 'create-outline', title: 'Add without a photo', hint: 'Just the details for now', onPress: () => void start.manual() },
    { key: 'starter', icon: 'shirt-outline', title: 'Starter Wardrobe', hint: 'Pick basics you already own, no photos needed', onPress: () => router.replace('/starter-wardrobe') },
  ]

  return (
    <Screen>
      <Text variant="title">How do you want to add clothes?</Text>
      <MeowdrobeMascot state={state} context={{ processing: photoBusy ? 'photo' : null }} size={64} message={photoBusy ? PHOTO_PROCESSING : lineFor(state)} style={{ marginTop: t.spacing(3) }} />
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
        {options.map((o) => (
          <Pressable
            key={o.key}
            accessibilityRole="button"
            accessibilityLabel={o.title}
            accessibilityState={{ busy: busy === o.key, disabled: busy !== null }}
            disabled={busy !== null}
            onPress={o.onPress}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: t.spacing(3), minHeight: 64, padding: t.spacing(3), borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border, backgroundColor: t.colors.surface, opacity: pressed ? 0.85 : 1 })}
          >
            <Ionicons name={o.icon} size={24} color={t.colors.primary} />
            <View style={{ flex: 1 }}>
              <Text variant="body">{o.title}</Text>
              <Text variant="secondary">{o.hint}</Text>
            </View>
          </Pressable>
        ))}
      </View>
    </Screen>
  )
}
