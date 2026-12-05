import { Image } from 'expo-image'
import { useEffect, type ReactNode } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from '@/ui/Text'
import { MASCOT_STATES, POSE_SOURCES, poseFor, type MascotContext, type MascotPose, type MascotState } from './states'

export interface MeowdrobeMascotProps {
  state: MascotState
  /** Для позы обработки (фото → ноутбук, образ → наушники). */
  context?: Pick<MascotContext, 'processing'>
  /** Явная поза (редко: например, приветствие онбординга другой позой). */
  pose?: MascotPose
  size?: number
  /** Реплика в облачке; null — без облачка. */
  message?: string | null
  bubblePlacement?: 'right' | 'below' | 'left'
  onPress?: () => void
  accessibilityLabel?: string
  /** Кнопки под облачком (действия кошки). */
  children?: ReactNode
  style?: StyleProp<ViewStyle>
}

/** Единый компонент кошки Meowdrobe: поза по состоянию, лёгкая анимация, облачко с репликой. */
export function MeowdrobeMascot({ state, context, pose, size = 96, message = null, bubblePlacement = 'right', onPress, accessibilityLabel, children, style }: MeowdrobeMascotProps) {
  const t = useTheme()
  const reduceMotion = useReducedMotion()
  const def = MASCOT_STATES[state]
  const finalPose = pose ?? poseFor(state, context)
  const anim = reduceMotion ? 'none' : def.animation

  const scale = useSharedValue(1)
  const lift = useSharedValue(0)

  useEffect(() => {
    cancelAnimation(scale)
    cancelAnimation(lift)
    scale.value = 1
    lift.value = 0
    if (anim === 'breathe' || anim === 'sleep') {
      const ms = anim === 'sleep' ? 2600 : 2000
      scale.value = withRepeat(withSequence(withTiming(1.025, { duration: ms, easing: Easing.inOut(Easing.sin) }), withTiming(1, { duration: ms, easing: Easing.inOut(Easing.sin) })), -1, false)
    } else if (anim === 'celebrate') {
      lift.value = withSequence(withTiming(-10, { duration: 160 }), withSpring(0, { damping: 6 }), withDelay(120, withTiming(-6, { duration: 140 })), withSpring(0, { damping: 8 }))
    }
    return () => {
      cancelAnimation(scale)
      cancelAnimation(lift)
    }
  }, [anim, scale, lift, finalPose])

  // Дыхание: тянем по вертикали от низа, чтобы кошка не «плавала».
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: lift.value + (size * (1 - scale.value)) / 2 }, { scaleY: scale.value }] }))

  const picture = (
    <View style={{ width: size, height: size }}>
      <Animated.View key={finalPose} entering={reduceMotion ? undefined : FadeIn.duration(220)} style={[{ width: size, height: size }, body]}>
        <Image
          source={POSE_SOURCES[finalPose].image}
          contentFit="contain"
          style={{ width: size, height: size }}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        />
      </Animated.View>
      {anim === 'sleep' ? <Zzz size={size} /> : null}
    </View>
  )

  const cat = onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? (state === 'sleeping' ? 'Wake the Meowdrobe cat' : 'Meowdrobe cat')}
      onPress={onPress}
      hitSlop={8}
      testID="mascot"
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      {picture}
    </Pressable>
  ) : (
    <View testID="mascot" accessible accessibilityLabel={accessibilityLabel ?? 'Meowdrobe cat'}>
      {picture}
    </View>
  )

  if (!message && !children) return <View style={style}>{cat}</View>

  const row = bubblePlacement !== 'below'
  return (
    <View style={[{ flexDirection: row ? (bubblePlacement === 'left' ? 'row-reverse' : 'row') : 'column', alignItems: row ? 'center' : 'flex-start', gap: t.spacing(2) }, style]}>
      {cat}
      <View style={{ flex: row ? 1 : undefined, alignSelf: row ? undefined : 'stretch', gap: t.spacing(2) }}>
        {message ? <SpeechBubble key={message} text={message} tail={bubblePlacement} /> : null}
        {children}
      </View>
    </View>
  )
}

export function SpeechBubble({ text, tail = 'right' }: { text: string; tail?: 'right' | 'below' | 'left' }) {
  const t = useTheme()
  const reduceMotion = useReducedMotion()
  return (
    <Animated.View
      entering={reduceMotion ? undefined : FadeInDown.duration(220)}
      exiting={reduceMotion ? undefined : FadeOut.duration(120)}
      accessibilityLiveRegion="polite"
      style={{
        backgroundColor: t.colors.surface,
        borderColor: t.colors.border,
        borderWidth: 1,
        borderRadius: 16,
        borderTopLeftRadius: tail === 'right' ? 4 : 16,
        borderTopRightRadius: tail === 'left' ? 4 : 16,
        paddingHorizontal: t.spacing(3),
        paddingVertical: t.spacing(2),
      }}
    >
      <Text variant="body" testID="mascot-message">{text}</Text>
    </Animated.View>
  )
}

/** Плавающие Zzz над спящей кошкой. */
function Zzz({ size }: { size: number }) {
  const t = useTheme()
  return (
    <View pointerEvents="none" style={{ position: 'absolute', right: -size * 0.05, top: -size * 0.12, width: size * 0.5, height: size * 0.5 }}>
      {[0, 1, 2].map((i) => (
        <FloatingZ key={i} delay={i * 900} x={i * size * 0.1} fontSize={10 + i * 3} color={t.colors.primary} />
      ))}
    </View>
  )
}

function FloatingZ({ delay, x, fontSize, color }: { delay: number; x: number; fontSize: number; color: string }) {
  const p = useSharedValue(0)
  useEffect(() => {
    p.value = withDelay(delay, withRepeat(withTiming(1, { duration: 2700, easing: Easing.out(Easing.quad) }), -1, false))
    return () => cancelAnimation(p)
  }, [delay, p])
  const s = useAnimatedStyle(() => ({ opacity: p.value < 0.15 ? p.value / 0.15 : 1 - (p.value - 0.15) / 0.85, transform: [{ translateY: -p.value * 22 }, { translateX: x + p.value * 6 }] }))
  return (
    <Animated.Text style={[{ position: 'absolute', bottom: 0, left: 0, fontSize, fontWeight: '700', color }, s]} accessibilityElementsHidden>
      z
    </Animated.Text>
  )
}
