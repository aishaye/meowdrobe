import { useQueryClient } from '@tanstack/react-query'
import { useMemo, type PropsWithChildren } from 'react'
import { useAuth } from '@/features/auth/AuthProvider'
import { usePurgeArchived } from '@/features/closet/useItemActions'
import { clearCacheOnOwnerChange, useCacheOwnerGuard } from './owner-cache'
import { DataProvider } from './DataProvider'
import { createExpoMedia } from './media.expo'
import { createSupabaseRepos } from './repos/supabase'
import { supabase } from './supabase'

function StartupTasks() {
  usePurgeArchived()
  return null
}

/**
 * Строит репозитории для текущей сессии. Должен стоять внутри AuthGate: сессия там уже есть.
 * Дети не рендерятся, пока кэш не восстановлен с диска и не сверен с владельцем (useCacheOwnerGuard).
 */
export function DataGate({ children }: PropsWithChildren) {
  const { session } = useAuth()
  const ownerId = session?.user.id ?? null
  const qc = useQueryClient()
  const ownerChecked = useCacheOwnerGuard(ownerId)
  const repos = useMemo(() => {
    if (!ownerId || !ownerChecked) return null
    clearCacheOnOwnerChange(qc, ownerId)
    return createSupabaseRepos(supabase, ownerId, createExpoMedia())
  }, [ownerId, ownerChecked, qc])
  if (!repos) return null
  return (
    <DataProvider repos={repos}>
      <StartupTasks />
      {children}
    </DataProvider>
  )
}
