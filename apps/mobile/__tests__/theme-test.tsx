import { resolveThemeName, themes } from '@/theme/tokens'

describe('resolveThemeName', () => {
  it('defaults to purple', () => {
    expect(resolveThemeName(undefined)).toBe('purple')
    expect(resolveThemeName('')).toBe('purple')
  })
  it('accepts paper', () => {
    expect(resolveThemeName('paper')).toBe('paper')
  })
  it('falls back to purple on unknown values', () => {
    expect(resolveThemeName('banana')).toBe('purple')
  })
})

describe('themes', () => {
  it('purple uses the brief colours', () => {
    expect(themes.purple.colors.primary).toBe('#7654B4')
    expect(themes.purple.colors.background).toBe('#FAF9F7')
  })
  it('paper uses the landing colours', () => {
    expect(themes.paper.colors.primary).toBe('#111111')
    expect(themes.paper.colors.accent).toBe('#ff4f91')
  })
  it('keeps body text at 16 and labels at 12 or more', () => {
    for (const t of Object.values(themes)) {
      expect(t.typography.body.fontSize).toBe(16)
      expect(t.typography.label.fontSize).toBeGreaterThanOrEqual(12)
    }
  })
})
