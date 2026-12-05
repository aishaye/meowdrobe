import { CATEGORIES, CATEGORY_LABELS, type Category } from '@meowdrobe/db'
import { ScrollView, View } from 'react-native'
import type { Location } from '@/data/types'
import { COLORS, COLOR_LABELS } from '@/lib/colors'
import { useTheme } from '@/theme/ThemeProvider'
import { Chip } from '@/ui/Chip'
import { Field } from '@/ui/Field'
import { Text } from '@/ui/Text'

export interface ItemFormValue {
  name: string
  category: Category | null
  primaryColor: string | null
  locationId: string | null
  brand: string
  notes: string
}

export const emptyItemForm = (locationId: string | null = null): ItemFormValue => ({ name: '', category: null, primaryColor: null, locationId, brand: '', notes: '' })

export type ValidItemForm = Omit<ItemFormValue, 'category' | 'brand' | 'notes'> & { category: Category; brand: string | null; notes: string | null }

export function validateItemForm(v: ItemFormValue): { ok: true; data: ValidItemForm } | { ok: false; error: string } {
  if (!v.category) return { ok: false, error: 'Pick a category' }
  if (v.name.trim().length > 80) return { ok: false, error: 'Keep the name under 80 characters' }
  return { ok: true, data: { name: v.name.trim(), category: v.category, primaryColor: v.primaryColor, locationId: v.locationId, brand: v.brand.trim() || null, notes: v.notes.trim() || null } }
}

export function ItemForm({ value, onChange, locations, error }: { value: ItemFormValue; onChange: (v: ItemFormValue) => void; locations: Location[]; error?: string | null }) {
  const t = useTheme()
  const set = <K extends keyof ItemFormValue>(k: K, val: ItemFormValue[K]) => onChange({ ...value, [k]: val })
  return (
    <View style={{ gap: t.spacing(4) }}>
      <Field label="Name" value={value.name} onChangeText={(name) => set('name', name)} placeholder="Optional, e.g. Black wool coat" />
      <View style={{ gap: t.spacing(2) }}>
        <Text variant="label">Category</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
          {CATEGORIES.map((c) => (
            <Chip key={c} label={CATEGORY_LABELS[c]} selected={value.category === c} onPress={() => set('category', value.category === c ? null : c)} />
          ))}
        </View>
        {error ? <Text variant="secondary" style={{ color: t.colors.danger }}>{error}</Text> : null}
      </View>
      <View style={{ gap: t.spacing(2) }}>
        <Text variant="label">Colour</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2) }}>
          {COLORS.map((c) => (
            <Chip key={c} label={COLOR_LABELS[c]} selected={value.primaryColor === c} onPress={() => set('primaryColor', value.primaryColor === c ? null : c)} />
          ))}
        </ScrollView>
      </View>
      <View style={{ gap: t.spacing(2) }}>
        <Text variant="label">Where is this item?</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
          {locations.map((l) => (
            <Chip key={l.id} label={l.name} selected={value.locationId === l.id} onPress={() => set('locationId', l.id)} />
          ))}
          <Chip label="No place" selected={value.locationId === null} onPress={() => set('locationId', null)} />
        </View>
      </View>
      <Field label="Brand" value={value.brand} onChangeText={(brand) => set('brand', brand)} placeholder="Optional" />
      <Field label="Notes" value={value.notes} onChangeText={(notes) => set('notes', notes)} placeholder="Optional" multiline />
    </View>
  )
}
