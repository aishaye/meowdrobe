import { createContext, useContext, type PropsWithChildren } from 'react'
import { resolveThemeName, themes, type Theme } from './tokens'

const ThemeContext = createContext<Theme>(themes.purple)

export function ThemeProvider({ children, name }: PropsWithChildren<{ name?: string }>) {
  const theme = themes[resolveThemeName(name ?? process.env.EXPO_PUBLIC_THEME)]
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

export function useTheme(): Theme {
  return useContext(ThemeContext)
}
