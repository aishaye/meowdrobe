import { Ionicons } from '@expo/vector-icons'
import { View } from 'react-native'
import type { Item } from '@/data/types'
import { useTheme } from '@/theme/ThemeProvider'
import { ItemCard } from '@/features/closet/ItemCard'
import { useSignedUrls } from '@/features/closet/useSignedUrls'

/** Сетка вещей с множественным выбором. accessibilityLabel карточки — название вещи, state.selected отражает выбор. */
export function OutfitPicker({ items, selected, onToggle }: { items: Item[]; selected: string[]; onToggle: (id: string) => void }) {
  const t = useTheme()
  const urls = useSignedUrls(items.flatMap((i) => (i.images[0] ? [i.images[0].storagePath] : [])))
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(3) }}>
      {items.map((item) => {
        const on = selected.includes(item.id)
        return (
          <View key={item.id} style={{ width: '47%' }}>
            <View style={{ borderWidth: 2, borderColor: on ? t.colors.primary : 'transparent', borderRadius: t.radius.card + 2 }}>
              <ItemCard item={item} coverUri={item.images[0] ? urls[item.images[0].storagePath] : undefined} onPress={() => onToggle(item.id)} selected={on} />
            </View>
            {on ? (
              <View pointerEvents="none" style={{ position: 'absolute', top: t.spacing(2), right: t.spacing(2), backgroundColor: t.colors.primary, borderRadius: t.radius.chip, width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
                <Ionicons name="checkmark" size={16} color={t.colors.onPrimary} />
              </View>
            ) : null}
          </View>
        )
      })}
    </View>
  )
}
