import type { PropsWithChildren } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import { useAuth } from './AuthProvider'

export function AuthGate({ children }: PropsWithChildren) {
  const t = useTheme()
  const { status, error, retry } = useAuth()
  if (status === 'ready') return <>{children}</>
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background, alignItems: 'center', justifyContent: 'center', padding: t.spacing(6), gap: t.spacing(4) }}>
      {status === 'loading' ? (
        <ActivityIndicator color={t.colors.primary} accessibilityLabel="Loading" />
      ) : (
        <>
          <Text variant="title" style={{ textAlign: 'center' }}>Couldn't connect</Text>
          <Text variant="secondary" style={{ textAlign: 'center' }}>{error}</Text>
          <Button label="Retry" onPress={retry} />
        </>
      )}
    </View>
  )
}
