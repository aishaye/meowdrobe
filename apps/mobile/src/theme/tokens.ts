export type ThemeName = 'purple' | 'paper'

export interface ThemeColors {
  primary: string
  primaryStrong: string
  primarySoft: string
  onPrimary: string
  background: string
  surface: string
  text: string
  textSecondary: string
  border: string
  danger: string
  accent: string
}

export interface TypeStyle {
  fontFamily: string
  fontSize: number
  lineHeight: number
  letterSpacing?: number
  textTransform?: 'uppercase' | 'none'
}

export interface Theme {
  name: ThemeName
  colors: ThemeColors
  radius: { card: number; chip: number; field: number }
  spacing: (n: number) => number
  typography: {
    display: TypeStyle
    title: TypeStyle
    body: TypeStyle
    secondary: TypeStyle
    label: TypeStyle
  }
  touchTarget: number
}

export const FONT = {
  display: 'InstrumentSerif_400Regular',
  ui: 'SpaceGrotesk_400Regular',
  uiMedium: 'SpaceGrotesk_500Medium',
  uiSemibold: 'SpaceGrotesk_600SemiBold',
  mono: 'IBMPlexMono_500Medium',
} as const

const typography: Theme['typography'] = {
  display: { fontFamily: FONT.display, fontSize: 34, lineHeight: 36, letterSpacing: -0.5 },
  title: { fontFamily: FONT.uiSemibold, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: FONT.ui, fontSize: 16, lineHeight: 22 },
  secondary: { fontFamily: FONT.ui, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: FONT.mono, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, textTransform: 'uppercase' },
}

const spacing = (n: number) => n * 4

export const themes: Record<ThemeName, Theme> = {
  purple: {
    name: 'purple',
    colors: {
      primary: '#7654B4',
      primaryStrong: '#49316E',
      primarySoft: '#EEE8F8',
      onPrimary: '#FFFFFF',
      background: '#FAF9F7',
      surface: '#FFFFFF',
      text: '#242126',
      textSecondary: '#77717A',
      border: '#E8E4EA',
      danger: '#B4323A',
      accent: '#7654B4',
    },
    radius: { card: 12, chip: 999, field: 12 },
    spacing,
    typography,
    touchTarget: 48,
  },
  paper: {
    name: 'paper',
    colors: {
      primary: '#111111',
      primaryStrong: '#111111',
      primarySoft: '#f3efe9',
      onPrimary: '#FFFFFF',
      background: '#f7f7f4',
      surface: '#ffffff',
      text: '#111111',
      textSecondary: 'rgba(17,17,17,0.6)',
      border: 'rgba(17,17,17,0.22)',
      danger: '#7a1028',
      accent: '#ff4f91',
    },
    radius: { card: 0, chip: 999, field: 0 },
    spacing,
    typography,
    touchTarget: 48,
  },
}

export function resolveThemeName(raw: string | undefined): ThemeName {
  return raw === 'paper' ? 'paper' : 'purple'
}
