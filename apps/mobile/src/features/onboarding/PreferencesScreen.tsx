import { useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { View } from 'react-native'
import { useRepos } from '@/data/DataProvider'
import { qk } from '@/data/query-keys'
import { PREFERENCE_QUESTIONS } from '@/lib/onboarding'
import { describeError } from '@/lib/errors'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Chip } from '@/ui/Chip'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useToast } from '@/ui/Toast'
import { StepHeader } from './StepHeader'

export function PreferencesScreen() {
  const t = useTheme()
  const router = useRouter()
  const toast = useToast()
  const { profile } = useRepos()
  const qc = useQueryClient()
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const go = () => router.push('/first-location')
  const save = async () => {
    if (Object.keys(answers).length === 0) return go()
    setSaving(true)
    try {
      await profile.updatePreferences(answers)
      await qc.invalidateQueries({ queryKey: qk.profile })
      go()
    } catch (e) {
      toast.show({ message: describeError(e) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Screen>
      <StepHeader step="preferences" onSkip={go} />
      <Text variant="display">A few quick questions</Text>
      <Text variant="secondary" style={{ marginTop: t.spacing(1) }}>Each one is optional.</Text>
      <View style={{ marginTop: t.spacing(6), gap: t.spacing(6) }}>
        {PREFERENCE_QUESTIONS.map((q) => (
          <View key={q.key} style={{ gap: t.spacing(2) }}>
            <Text variant="title">{q.title}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2) }}>
              {q.options.map((o) => (
                <Chip key={o.value} label={o.label} selected={answers[q.key] === o.value} onPress={() => setAnswers((a) => (a[q.key] === o.value ? Object.fromEntries(Object.entries(a).filter(([k]) => k !== q.key)) : { ...a, [q.key]: o.value }))} />
              ))}
            </View>
          </View>
        ))}
      </View>
      <Button label="Continue" onPress={() => void save()} loading={saving} style={{ marginTop: t.spacing(8) }} />
    </Screen>
  )
}
