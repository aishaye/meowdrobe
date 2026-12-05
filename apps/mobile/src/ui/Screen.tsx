import type { ComponentRef, PropsWithChildren, RefObject } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/theme/ThemeProvider'

export function Screen({ children, scroll = true, scrollRef }: PropsWithChildren<{ scroll?: boolean; scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null> }>) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const base = { flex: 1, backgroundColor: t.colors.background }
  const pad = { paddingTop: insets.top + t.spacing(2), paddingHorizontal: t.spacing(4), paddingBottom: t.spacing(6) }
  if (!scroll) return <View style={[base, pad]}>{children}</View>
  return (
    <ScrollView ref={scrollRef} style={base} contentContainerStyle={pad} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" automaticallyAdjustKeyboardInsets>
      {children}
    </ScrollView>
  )
}
