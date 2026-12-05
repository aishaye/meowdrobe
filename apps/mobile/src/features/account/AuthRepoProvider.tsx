import { createContext, useContext, type PropsWithChildren } from 'react'
import type { AuthRepo } from '@/data/repos/auth'

const Ctx = createContext<AuthRepo | null>(null)

export function AuthRepoProvider({ repo, children }: PropsWithChildren<{ repo: AuthRepo }>) {
  return <Ctx.Provider value={repo}>{children}</Ctx.Provider>
}

export function useAuthRepo(): AuthRepo {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useAuthRepo must be used inside AuthRepoProvider')
  return ctx
}
