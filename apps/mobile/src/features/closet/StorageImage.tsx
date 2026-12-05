import { Image } from 'expo-image'
import type { ImageStyle, StyleProp, ViewStyle } from 'react-native'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { useSignedUrls } from './useSignedUrls'

/** Картинка из приватного bucket по пути. Пока URL нет (или его не удалось получить), рисует мягкую заглушку. */
export function StorageImage({ path, style, alt = '' }: { path: string; style?: StyleProp<ViewStyle & ImageStyle>; alt?: string }) {
  const t = useTheme()
  const urls = useSignedUrls([path])
  const uri = urls[path]
  if (!uri) return <View accessibilityLabel={alt} style={[{ backgroundColor: t.colors.primarySoft }, style]} />
  return <Image testID={`image-${path}`} accessibilityLabel={alt} source={{ uri, cacheKey: path }} contentFit="cover" transition={150} cachePolicy="memory-disk" style={style} />
}
