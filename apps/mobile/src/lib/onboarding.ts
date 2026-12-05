export const ONBOARDING_STEPS = ['welcome', 'preferences', 'first-location', 'starter', 'first-clothes'] as const
export type OnboardingStep = (typeof ONBOARDING_STEPS)[number]

export function stepLabel(step: OnboardingStep): string {
  return `${ONBOARDING_STEPS.indexOf(step) + 1} of ${ONBOARDING_STEPS.length}`
}

export function nextStep(step: OnboardingStep): OnboardingStep | null {
  const i = ONBOARDING_STEPS.indexOf(step)
  return ONBOARDING_STEPS[i + 1] ?? null
}

/** Новый пользователь идёт в онбординг; «Explore first» (локальный флаг) или завершённый тур ведут на Home. */
export function resolveEntry(input: { onboardingCompletedAt: string | null; dismissed: boolean }): 'onboarding' | 'home' {
  if (input.onboardingCompletedAt) return 'home'
  return input.dismissed ? 'home' : 'onboarding'
}

export interface PreferenceQuestion {
  key: string
  title: string
  options: { value: string; label: string }[]
}

export const PREFERENCE_QUESTIONS: PreferenceQuestion[] = [
  { key: 'goal', title: 'What would help you most?', options: [{ value: 'find', label: 'Find things faster' }, { value: 'plan', label: 'Plan outfits' }, { value: 'track', label: 'Keep track across places' }] },
  { key: 'size', title: 'How big is your wardrobe?', options: [{ value: 'small', label: 'Under 50 items' }, { value: 'medium', label: '50 to 200' }, { value: 'large', label: 'More than 200' }] },
  { key: 'places', title: 'Where do your clothes live?', options: [{ value: 'one', label: 'One place' }, { value: 'several', label: 'A few places' }, { value: 'travel', label: 'I travel a lot' }] },
]
