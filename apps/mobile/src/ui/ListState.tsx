import type { PropsWithChildren, ReactNode } from 'react'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from './Button'
import { Skeleton } from './Skeleton'
import { Text } from './Text'

export type ListStatus = 'pending' | 'error' | 'empty' | 'ready'

/**
 * Четыре состояния списка из спеки §12. `empty` — готовый ReactNode (обычно EmptyState),
 * `children` рендерятся только в состоянии `ready`.
 */
export function ListState({ status, error, onRetry, empty, children, skeletonRows = 3 }: PropsWithChildren<{ status: ListStatus; error?: string | null; onRetry: () => void; empty: ReactNode; skeletonRows?: number }>) {
  const t = useTheme()
  if (status === 'pending') {
    return (
      <View style={{ gap: t.spacing(3) }} testID="list-loading">
        {Array.from({ length: skeletonRows }, (_, i) => (
          <Skeleton key={i} height={72} />
        ))}
      </View>
    )
  }
  if (status === 'error') {
    return (
      <View style={{ gap: t.spacing(3), alignItems: 'center', padding: t.spacing(4) }}>
        <Text variant="title" style={{ textAlign: 'center' }}>Couldn't load this</Text>
        <Text variant="secondary" style={{ textAlign: 'center' }}>{error ?? 'Something went wrong'}</Text>
        <Button label="Retry" variant="secondary" onPress={onRetry} />
      </View>
    )
  }
  if (status === 'empty') return <>{empty}</>
  return <>{children}</>
}

export function listStatus(q: { isPending: boolean; isError: boolean }, count: number): ListStatus {
  if (q.isPending) return 'pending'
  if (q.isError) return 'error'
  return count === 0 ? 'empty' : 'ready'
}
