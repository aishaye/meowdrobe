import { ScrollView } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Chip } from '@/ui/Chip'
import { useLocations } from './useLocations'

export type LocationChoice = 'all' | 'unplaced' | string

export function LocationSwitcher({ value, onChange, includeAll = true, includeUnplaced = true }: { value: LocationChoice; onChange: (v: LocationChoice) => void; includeAll?: boolean; includeUnplaced?: boolean }) {
  const t = useTheme()
  const { data: locations = [] } = useLocations()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: t.spacing(2), paddingVertical: t.spacing(1) }} accessibilityLabel="Places">
      {includeAll ? <Chip label="All places" selected={value === 'all'} onPress={() => onChange('all')} /> : null}
      {locations.map((l) => (
        <Chip key={l.id} label={l.name} selected={value === l.id} onPress={() => onChange(l.id)} />
      ))}
      {includeUnplaced ? <Chip label="No place" selected={value === 'unplaced'} onPress={() => onChange('unplaced')} /> : null}
    </ScrollView>
  )
}
