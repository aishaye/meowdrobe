import { useRouter } from 'expo-router'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { CitySearch } from './CitySearch'
import { useSetCity, useWeather } from './useWeather'

export function WeatherCityScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { city } = useWeather()
  const setCity = useSetCity()
  const done = () => (router.canGoBack() ? router.back() : router.replace('/'))
  return (
    <Screen>
      <Text variant="title">Your city for weather</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>Used for the forecast on Home, in the planner and for weather-aware looks. Only the city goes to the weather service.</Text>
      {city ? <Text variant="body" style={{ marginTop: t.spacing(3) }}>{`Now: ${city.name}${city.country ? `, ${city.country}` : ''}`}</Text> : null}
      <View style={{ marginTop: t.spacing(4) }}>
        <CitySearch onPick={(c) => setCity.mutate(c, { onSuccess: () => { toast.show({ message: `Weather for ${c.name}.`, mascot: 'sunglasses' }); done() }, onError: (e) => toast.show({ message: describeError(e), mascot: 'confused' }) })} />
      </View>
      {city ? <Button label="Remove city" variant="ghost" onPress={() => setCity.mutate(null, { onSuccess: done })} style={{ marginTop: t.spacing(4) }} /> : null}
    </Screen>
  )
}
