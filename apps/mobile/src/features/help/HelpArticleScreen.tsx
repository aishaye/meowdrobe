import { useLocalSearchParams, useRouter } from 'expo-router'
import { View } from 'react-native'
import { helpArticle } from '@/lib/assistant/help'
import { useTheme } from '@/theme/ThemeProvider'
import { EmptyState } from '@/ui/EmptyState'
import { IconButton } from '@/ui/IconButton'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'

export function HelpArticleScreen() {
  const t = useTheme()
  const router = useRouter()
  const { slug } = useLocalSearchParams<{ slug: string }>()
  const article = helpArticle(slug)
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'))
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton name="chevron-back" label="Back" onPress={goBack} />
        <Text variant="label">Help</Text>
      </View>
      {article ? (
        <View style={{ marginTop: t.spacing(3), gap: t.spacing(3) }}>
          <Text variant="display">{article.title}</Text>
          <Text variant="body">{article.body}</Text>
        </View>
      ) : (
        <EmptyState title="This article doesn't exist." action={{ label: 'Back', onPress: goBack }} />
      )}
    </Screen>
  )
}
