import { createContext, useContext, type PropsWithChildren } from 'react'
import type { Repos } from './repos/types'

const ReposContext = createContext<Repos | null>(null)

export function DataProvider({ repos, children }: PropsWithChildren<{ repos: Repos }>) {
  return <ReposContext.Provider value={repos}>{children}</ReposContext.Provider>
}

export function useRepos(): Repos {
  const ctx = useContext(ReposContext)
  if (!ctx) throw new Error('useRepos must be used inside DataProvider')
  return ctx
}
