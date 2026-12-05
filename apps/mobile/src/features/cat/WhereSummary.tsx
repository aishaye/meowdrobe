import { Pressable, View } from 'react-native'
import { countByLocation } from '@/lib/closet-query'
import { useTheme } from '@/theme/ThemeProvider'
import { Card } from '@/ui/Card'
import { Text } from '@/ui/Text'
import { useItems } from '@/features/closet/useItems'
import { useLocations } from '@/features/locations/useLocations'

/** Сводка «где мои вещи»: место · N items; тап открывает Closet с этим местом. */
export function WhereSummary({ onPick }: { onPick: (locationId: 'unplaced' | string) => void }) {
  const t = useTheme()
  const { data: items = [] } = useItems()
  const { data: locations = [] } = useLocations()
  const counts = countByLocation(items)
  const label = (name: string, n: number) => `${name} · ${n} ${n === 1 ? 'item' : 'items'}`
  if (locations.length === 0 && counts.unplaced === 0) return <Text variant="secondary">You haven't added any places or clothes yet.</Text>
  return (
    <View style={{ gap: t.spacing(2) }}>
      {locations.map((l) => (
        <Pressable key={l.id} accessibilityRole="button" accessibilityLabel={label(l.name, counts.byLocation[l.id] ?? 0)} onPress={() => onPick(l.id)}>
          <Card><Text variant="body">{label(l.name, counts.byLocation[l.id] ?? 0)}</Text></Card>
        </Pressable>
      ))}
      {counts.unplaced > 0 ? (
        <Pressable accessibilityRole="button" accessibilityLabel={label('No place', counts.unplaced)} onPress={() => onPick('unplaced')}>
          <Card><Text variant="body">{label('No place', counts.unplaced)}</Text></Card>
        </Pressable>
      ) : null}
    </View>
  )
}
