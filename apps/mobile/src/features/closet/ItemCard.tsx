import { CATEGORY_LABELS } from '@meowdrobe/db'
import { Pressable, View } from 'react-native'
import type { Item } from '@/data/types'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'
import { Image } from 'expo-image'
import { starterIdOf } from '@/lib/item-traits'
import { starterById } from '@/features/starter/catalog'

export function itemTitle(item: Item): string {
  return item.name.trim() || CATEGORY_LABELS[item.category]
}

export function ItemCard({ item, coverUri, onPress, selected }: { item: Item; coverUri?: string; onPress: () => void; selected?: boolean }) {
  const t = useTheme()
  const title = itemTitle(item)
  const cover = item.images[0]
  const starter = starterById(starterIdOf(item))
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} accessibilityState={selected === undefined ? undefined : { selected }} onPress={onPress} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ backgroundColor: t.colors.surface, borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border, overflow: 'hidden' }}>
        {starter && !cover ? (
          <View testID={`starter-${starter.id}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ aspectRatio: 3 / 4, width: '100%', backgroundColor: '#F4F1F8', alignItems: 'center', justifyContent: 'center' }}>
            <Image source={starter.image} contentFit="contain" style={{ width: '86%', height: '86%' }} />
          </View>
        ) : cover ? (
          coverUri ? (
            <Image
              testID={`image-${cover.storagePath}`}
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              source={{ uri: coverUri, cacheKey: cover.storagePath }}
              contentFit="cover"
              transition={150}
              cachePolicy="memory-disk"
              style={{ aspectRatio: 3 / 4, width: '100%' }}
            />
          ) : (
            <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ aspectRatio: 3 / 4, width: '100%', backgroundColor: t.colors.primarySoft }} />
          )
        ) : (
          <View testID={`placeholder-${item.id}`} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ aspectRatio: 3 / 4, width: '100%', backgroundColor: t.colors.primarySoft, alignItems: 'center', justifyContent: 'center' }}>
            <Text variant="label">{CATEGORY_LABELS[item.category]}</Text>
          </View>
        )}
        <View style={{ padding: t.spacing(2), gap: 2 }}>
          <Text variant="body" numberOfLines={1}>{title}</Text>
          <Text variant="label">{CATEGORY_LABELS[item.category]}</Text>
        </View>
      </View>
    </Pressable>
  )
}
