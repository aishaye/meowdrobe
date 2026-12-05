import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from './Button'
import { Text } from './Text'

export interface EmptyStateProps {
  title: string
  description?: string
  action?: { label: string; onPress: () => void }
  illustration?: ReactNode
}

export function EmptyState({ title, description, action, illustration }: EmptyStateProps) {
  const t = useTheme()
  return (
    <View style={{ alignItems: 'center', padding: t.spacing(6), gap: t.spacing(3) }}>
      {illustration}
      <Text variant="title" style={{ textAlign: 'center' }}>{title}</Text>
      {description ? <Text variant="secondary" style={{ textAlign: 'center' }}>{description}</Text> : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: t.spacing(2), alignSelf: 'stretch' }} /> : null}
    </View>
  )
}
