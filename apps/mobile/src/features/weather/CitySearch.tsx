import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { describeError } from '@/lib/errors'
import { searchCities, type City } from '@/lib/weather'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Field } from '@/ui/Field'
import { Text } from '@/ui/Text'

/** Поиск города (Open-Meteo geocoding). Отправляется только название города, которое ввёл пользователь. */
export function CitySearch({ label = 'City', onPick }: { label?: string; onPick: (city: City) => void }) {
  const t = useTheme()
  const [q, setQ] = useState('')
  const [results, setResults] = useState<City[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const search = async () => {
    setBusy(true)
    setError(null)
    try {
      setResults(await searchCities(q))
    } catch (e) {
      setError(describeError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <View style={{ gap: t.spacing(2) }}>
      <Field label={label} value={q} onChangeText={setQ} placeholder="e.g. Seoul" returnKeyType="search" onSubmitEditing={() => void search()} error={error} autoCapitalize="words" />
      <Button label="Search" variant="secondary" onPress={() => void search()} loading={busy} disabled={q.trim().length < 2} />
      {results && results.length === 0 ? <Text variant="secondary">No city found. Try another spelling.</Text> : null}
      {results?.map((c) => (
        <Pressable key={`${c.lat},${c.lon}`} accessibilityRole="button" accessibilityLabel={`${c.name}${c.country ? `, ${c.country}` : ''}`} onPress={() => onPick(c)} style={{ padding: t.spacing(3), borderRadius: t.radius.field, backgroundColor: t.colors.primarySoft }}>
          <Text variant="body">{`${c.name}${c.country ? `, ${c.country}` : ''}`}</Text>
        </Pressable>
      ))}
    </View>
  )
}
