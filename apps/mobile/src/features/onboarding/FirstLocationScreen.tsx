import { LOCATION_KINDS, LOCATION_KIND_LABELS, locationNameSchema, type LocationKind } from '@meowdrobe/db'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Field } from '@/ui/Field'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useCreateLocation, useSetCurrentLocation } from '@/features/locations/useLocations'
import { StepHeader } from './StepHeader'

export const NAME_ERROR = 'Give the place a name (up to 60 characters)'

export function FirstLocationScreen() {
  const t = useTheme()
  const router = useRouter()
  const create = useCreateLocation()
  const setCurrent = useSetCurrentLocation()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<LocationKind>('wardrobe')
  const [error, setError] = useState<string | null>(null)
  const go = () => router.push('/starter')

  const submit = () => {
    const parsed = locationNameSchema.safeParse(name)
    if (!parsed.success) return setError(NAME_ERROR)
    setError(null)
    create.mutate({ name: parsed.data, kind }, { onSuccess: (loc) => setCurrent.mutate(loc.id, { onSettled: go }), onError: (e) => setError(describeError(e)) })
  }

  return (
    <Screen>
      <StepHeader step="first-location" onSkip={go} />
      <Text variant="display">Where would you like to start?</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>A wardrobe, a suitcase, a room. You can add more later.</Text>
      <View style={{ marginTop: t.spacing(6), gap: t.spacing(3) }}>
        <Field label="Name" value={name} onChangeText={setName} placeholder="Berlin apartment" error={error} returnKeyType="done" onSubmitEditing={submit} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
          {LOCATION_KINDS.map((k) => (
            <Chip key={k} label={LOCATION_KIND_LABELS[k]} selected={kind === k} onPress={() => setKind(k)} />
          ))}
        </View>
      </View>
      <Button label="Continue" onPress={submit} loading={create.isPending || setCurrent.isPending} style={{ marginTop: t.spacing(8) }} />
    </Screen>
  )
}
