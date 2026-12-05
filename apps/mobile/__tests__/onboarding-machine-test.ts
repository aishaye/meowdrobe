import { ONBOARDING_STEPS, PREFERENCE_QUESTIONS, nextStep, resolveEntry, stepLabel } from '@/lib/onboarding'

test('five steps (optional starter wardrobe before the last) with progress labels and a terminal next', () => {
  expect(ONBOARDING_STEPS).toEqual(['welcome', 'preferences', 'first-location', 'starter', 'first-clothes'])
  expect(stepLabel('welcome')).toBe('1 of 5')
  expect(stepLabel('starter')).toBe('4 of 5')
  expect(stepLabel('first-clothes')).toBe('5 of 5')
  expect(nextStep('first-location')).toBe('starter')
  expect(nextStep('welcome')).toBe('preferences')
  expect(nextStep('first-clothes')).toBeNull()
})

test('entry resolution: new user → onboarding; dismissed or completed → home', () => {
  expect(resolveEntry({ onboardingCompletedAt: null, dismissed: false })).toBe('onboarding')
  expect(resolveEntry({ onboardingCompletedAt: null, dismissed: true })).toBe('home')
  expect(resolveEntry({ onboardingCompletedAt: '2026-01-01T00:00:00Z', dismissed: false })).toBe('home')
})

test('three skippable questions, each with 3 options and a stable key', () => {
  expect(PREFERENCE_QUESTIONS).toHaveLength(3)
  for (const q of PREFERENCE_QUESTIONS) {
    expect(q.options).toHaveLength(3)
    expect(q.key).toMatch(/^[a-z]+$/)
  }
})
