import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { useState } from 'react'
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Chip } from '@/ui/Chip'
import { Text } from '@/ui/Text'
import { STARTER_GROUPS, STARTER_ITEMS } from './catalog'

export interface StarterPickerProps {
  selected: string[]
  onChange: (ids: string[]) => void
  /** Уже в шкафу: показываем, но не даём выбрать второй раз. */
  owned?: Set<string>
}

/** Сетка Starter Wardrobe: фильтр по категории, множественный выбор, понятная отметка выбора. */
export function StarterPicker({ selected, onChange, owned = new Set() }: StarterPickerProps) {
  const t = useTheme()
  const { width } = useWindowDimensions()
  const [group, setGroup] = useState('all')
  const cols = width >= 700 ? 5 : 3
  const gap = t.spacing(2)
  const inner = Math.min(width, 900) - t.spacing(8)
  const tile = Math.floor((inner - gap * (cols - 1)) / cols)
  const visible = STARTER_ITEMS.filter(STARTER_GROUPS.find((g) => g.key === group)!.match)
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id])
  const selectable = visible.filter((s) => !owned.has(s.id)).map((s) => s.id)
  const allOn = selectable.length > 0 && selectable.every((id) => selected.includes(id))

  return (
    <View style={{ gap: t.spacing(3) }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }} accessibilityLabel="Starter categories">
        {STARTER_GROUPS.map((g) => (
          <Chip key={g.key} label={g.label} selected={group === g.key} onPress={() => setGroup(g.key)} />
        ))}
      </ScrollView>
      {selectable.length > 0 ? (
        <Pressable accessibilityRole="button" onPress={() => onChange(allOn ? selected.filter((id) => !selectable.includes(id)) : [...new Set([...selected, ...selectable])])} hitSlop={6} style={{ alignSelf: 'flex-start' }}>
          <Text variant="secondary" style={{ color: t.colors.primary }}>{allOn ? 'Clear these' : 'Select all shown'}</Text>
        </Pressable>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap }}>
        {visible.map((s) => {
          const isOwned = owned.has(s.id)
          const on = selected.includes(s.id)
          return (
            <Pressable
              key={s.id}
              testID={`starter-tile-${s.id}`}
              accessibilityRole="checkbox"
              accessibilityLabel={s.name}
              accessibilityState={{ checked: on || isOwned, disabled: isOwned }}
              disabled={isOwned}
              onPress={() => toggle(s.id)}
              style={({ pressed }) => ({ width: tile, opacity: pressed ? 0.85 : 1 })}
            >
              <View style={{ width: tile, height: tile, borderRadius: t.radius.card, backgroundColor: on ? t.colors.primarySoft : '#F4F1F8', borderWidth: 2, borderColor: on ? t.colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
                <Image source={s.image} contentFit="contain" style={{ width: tile * 0.84, height: tile * 0.84, opacity: isOwned ? 0.45 : 1 }} accessibilityElementsHidden />
                {on || isOwned ? (
                  <View style={{ position: 'absolute', top: 6, right: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: isOwned ? t.colors.textSecondary : t.colors.primary, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="checkmark" size={14} color={t.colors.onPrimary} />
                  </View>
                ) : null}
              </View>
              <Text variant="secondary" numberOfLines={2} style={{ marginTop: 4, fontSize: 12, lineHeight: 15 }}>{s.name}</Text>
              {isOwned ? <Text variant="label" style={{ fontSize: 10 }}>In your closet</Text> : null}
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

export function addLabel(n: number): string {
  if (n === 0) return 'Select items to add'
  return `Add ${n} ${n === 1 ? 'item' : 'items'} to my wardrobe`
}
