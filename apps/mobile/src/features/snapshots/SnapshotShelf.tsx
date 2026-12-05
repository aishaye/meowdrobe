import { useRouter } from 'expo-router'
import { Pressable, ScrollView, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'
import { StorageImage } from '@/features/closet/StorageImage'
import { useSnapshots } from './useSnapshots'

export function SnapshotShelf({ locationId }: { locationId: string }) {
  const t = useTheme()
  const router = useRouter()
  const { data: all = [] } = useSnapshots()
  const list = all.filter((s) => s.locationId === locationId)
  if (list.length === 0) return null
  return (
    <View style={{ gap: t.spacing(2) }}>
      <Text variant="title">Snapshots</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
        {list.map((s) => (
          <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`Snapshot: ${s.note ?? 'no note'}`} onPress={() => router.push({ pathname: '/closet/snapshot/[id]', params: { id: s.id } })}>
            <StorageImage path={s.storagePath} alt={s.note ?? 'Snapshot'} style={{ width: 120, height: 90, borderRadius: t.radius.card }} />
          </Pressable>
        ))}
      </ScrollView>
    </View>
  )
}
