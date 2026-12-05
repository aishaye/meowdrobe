import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { matchIntent, type Intent } from '@/lib/assistant/match-intent'
import { searchHelp, type HelpArticle } from '@/lib/assistant/help'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Card } from '@/ui/Card'
import { Chip } from '@/ui/Chip'
import { Field } from '@/ui/Field'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { MeowdrobeMascot } from '@/features/mascot/MeowdrobeMascot'
import type { MascotState } from '@/features/mascot/states'
import { WhereSummary } from './WhereSummary'

export const UNRECOGNIZED_COPY = 'I can help with adding, finding and moving clothes. Try one of these:'

type Panel = { kind: 'idle' } | { kind: 'where' } | { kind: 'help'; articles: HelpArticle[]; query: string } | { kind: 'unknown' }

export function CatPanelScreen() {
  const t = useTheme()
  const router = useRouter()
  const [text, setText] = useState('')
  const [panel, setPanel] = useState<Panel>({ kind: 'idle' })

  const state: MascotState = panel.kind === 'unknown' ? 'error' : panel.kind === 'help' || panel.kind === 'where' ? 'curious' : 'idle'

  const run = (intent: Intent) => {
    switch (intent.kind) {
      case 'add':
        return router.replace('/intake/choose')
      case 'find':
        return router.replace({ pathname: '/closet', params: { q: intent.query, ...(intent.category ? { category: intent.category } : {}) } })
      case 'where':
        return setPanel({ kind: 'where' })
      case 'outfit':
        return router.replace('/plan/outfit/new')
      case 'move':
        return router.replace({ pathname: '/closet', params: { pick: 'move', ...(intent.query ? { q: intent.query } : {}) } })
      case 'help':
        return setPanel({ kind: 'help', articles: searchHelp(intent.query), query: intent.query })
      default:
        return setPanel({ kind: 'unknown' })
    }
  }

  const quick: { label: string; intent: Intent }[] = [
    { label: 'Add clothes', intent: { kind: 'add' } },
    { label: 'Find something', intent: { kind: 'find', query: '', category: null, color: null } },
    { label: 'Where are my things?', intent: { kind: 'where' } },
    { label: 'Plan an outfit', intent: { kind: 'outfit' } },
    { label: 'Move an item', intent: { kind: 'move', query: '' } },
  ]

  return (
    <Screen>
      <View style={{ alignItems: 'center', gap: t.spacing(2) }}>
        <MeowdrobeMascot state={state} size={110} />
        <Text variant="title" style={{ textAlign: 'center' }}>Tell me what you need.</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing(2), marginTop: t.spacing(4) }}>
        {quick.map((q) => (
          <Chip key={q.label} label={q.label} onPress={() => run(q.intent)} />
        ))}
      </View>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
        <Field label="Ask the cat" value={text} onChangeText={setText} placeholder="e.g. find my black coat" autoCapitalize="none" returnKeyType="go" onSubmitEditing={() => run(matchIntent(text))} />
        <Button label="Go" variant="secondary" onPress={() => run(matchIntent(text))} />
      </View>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(3) }}>
        {panel.kind === 'unknown' ? <Text variant="body">{UNRECOGNIZED_COPY}</Text> : null}
        {panel.kind === 'where' ? <WhereSummary onPick={(locationId) => router.replace({ pathname: '/closet', params: { location: locationId } })} /> : null}
        {panel.kind === 'help' ? (
          panel.articles.length === 0 ? (
            <Text variant="secondary">No article matches that. Try "delete", "move" or "account".</Text>
          ) : (
            panel.articles.map((a) => (
              <Pressable key={a.slug} accessibilityRole="button" accessibilityLabel={a.title} onPress={() => router.push({ pathname: '/help/[slug]', params: { slug: a.slug } })}>
                <Card><Text variant="body">{a.title}</Text></Card>
              </Pressable>
            ))
          )
        ) : null}
      </View>
    </Screen>
  )
}
