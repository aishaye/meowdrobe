import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import { useRepos } from '@/data/DataProvider'
import { FLAG_ONBOARDING_DISMISSED, getFlag, setFlag } from '@/data/local-flags'
import { qk } from '@/data/query-keys'
import { resolveEntry } from '@/lib/onboarding'
import { useProfile } from '@/features/locations/useLocations'

interface OnboardingApi {
  /** null, пока не известно (профиль или флаг грузятся). */
  needsOnboarding: boolean | null
  /** «Explore first» или конец шагов: локальный флаг, тур ещё впереди. */
  dismiss: () => Promise<void>
  /** Конец тура: profiles.onboarding_completed_at. */
  complete: () => Promise<void>
}

const Ctx = createContext<OnboardingApi | null>(null)

export function OnboardingProvider({ children }: PropsWithChildren) {
  const { profile } = useRepos()
  const qc = useQueryClient()
  const profileQ = useProfile()
  const [dismissed, setDismissed] = useState<boolean | null>(null)

  useEffect(() => {
    let cancelled = false
    getFlag(FLAG_ONBOARDING_DISMISSED).then((v) => {
      if (!cancelled) setDismissed(v)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const needsOnboarding = useMemo(() => {
    if (dismissed === null || !profileQ.data) return profileQ.isError ? false : null
    return resolveEntry({ onboardingCompletedAt: profileQ.data.onboardingCompletedAt, dismissed }) === 'onboarding'
  }, [dismissed, profileQ.data, profileQ.isError])

  const dismiss = useCallback(async () => {
    await setFlag(FLAG_ONBOARDING_DISMISSED, true)
    setDismissed(true)
  }, [])

  const complete = useCallback(async () => {
    await profile.markOnboardingComplete()
    await qc.invalidateQueries({ queryKey: qk.profile })
  }, [profile, qc])

  const api = useMemo(() => ({ needsOnboarding, dismiss, complete }), [needsOnboarding, dismiss, complete])
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useOnboarding(): OnboardingApi {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useOnboarding must be used inside OnboardingProvider')
  return ctx
}
