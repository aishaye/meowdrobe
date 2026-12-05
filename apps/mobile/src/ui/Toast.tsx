import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import { Platform, Pressable, View } from 'react-native'
import { FullWindowOverlay } from 'react-native-screens'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'
import { Image } from 'expo-image'
import { POSE_SOURCES, type MascotPose } from '@/features/mascot/states'

export interface ToastOptions {
  message: string
  action?: { label: string; onPress: () => void }
  /** По умолчанию 3000 мс; для Undo передавать 5000. */
  durationMs?: number
  /** Вызывается, когда тост закрылся по таймеру (не по действию). */
  onTimeout?: () => void
  /** Маленькая реакция кошки слева от текста (без модалки). */
  mascot?: MascotPose
}

interface ToastApi {
  show: (opts: ToastOptions) => void
}

const ToastContext = createContext<ToastApi | null>(null)

interface Active extends ToastOptions {
  key: number
}

export function ToastProvider({ children }: PropsWithChildren) {
  const [active, setActive] = useState<Active | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pending = useRef<(() => void) | undefined>(undefined)
  const seq = useRef(0)

  /** Отмена: таймер и отложенный onTimeout сбрасываются (путь действия, например Undo). */
  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    pending.current = undefined
  }, [])

  /** Досрочно завершает активный тост: если таймер ещё идёт, один раз вызывает его onTimeout. */
  const flush = useCallback(() => {
    if (!timer.current) return
    const cb = pending.current
    clear()
    cb?.()
  }, [clear])

  const show = useCallback(
    (opts: ToastOptions) => {
      flush()
      const key = ++seq.current
      setActive({ ...opts, key })
      pending.current = opts.onTimeout
      timer.current = setTimeout(() => {
        timer.current = null
        pending.current = undefined
        setActive((cur) => (cur?.key === key ? null : cur))
        opts.onTimeout?.()
      }, opts.durationMs ?? 3000)
    },
    [flush],
  )

  useEffect(() => flush, [flush])

  const api = useMemo(() => ({ show }), [show])
  return (
    <ToastContext.Provider value={api}>
      {children}
      {active ? <ToastView toast={active} onAction={() => { clear(); setActive(null); active.action?.onPress() }} /> : null}
    </ToastContext.Provider>
  )
}

/** На iOS formSheet — отдельное нативное окно поверх корня: тост должен жить в FullWindowOverlay. */
function Overlay({ children }: PropsWithChildren) {
  if (Platform.OS === 'ios' && typeof FullWindowOverlay === 'function') return <FullWindowOverlay>{children}</FullWindowOverlay>
  return <>{children}</>
}

function ToastView({ toast, onAction }: { toast: Active; onAction: () => void }) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  return (
    <Overlay>
    <View
      pointerEvents="box-none"
      accessibilityLiveRegion="polite"
      style={{ position: 'absolute', left: t.spacing(4), right: t.spacing(4), bottom: insets.bottom + 72 }}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: t.spacing(3),
          backgroundColor: t.colors.text,
          borderRadius: t.radius.card,
          paddingHorizontal: t.spacing(4),
          paddingVertical: t.spacing(3),
          shadowColor: '#000',
          shadowOpacity: 0.15,
          shadowRadius: 8,
          shadowOffset: { width: 0, height: 4 },
          elevation: 4,
        }}
      >
        {toast.mascot ? <Image testID="toast-mascot" source={POSE_SOURCES[toast.mascot].image} contentFit="contain" style={{ width: 40, height: 40, marginVertical: -6 }} accessibilityElementsHidden /> : null}
        <Text variant="body" style={{ color: t.colors.surface, flex: 1 }}>{toast.message}</Text>
        {toast.action ? (
          <Pressable accessibilityRole="button" accessibilityLabel={toast.action.label} onPress={onAction} hitSlop={8} style={{ minHeight: 36, justifyContent: 'center' }}>
            <Text variant="body" style={{ color: t.colors.primarySoft, fontFamily: t.typography.title.fontFamily }}>{toast.action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
    </Overlay>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
