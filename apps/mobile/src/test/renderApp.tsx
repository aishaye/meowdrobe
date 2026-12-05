import { QueryClient, QueryClientProvider, useQueryClient } from '@tanstack/react-query'
import { renderRouter } from 'expo-router/testing-library'
import { useMemo, type ComponentType, type ReactNode } from 'react'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { createMemoryAuth } from '@/data/repos/auth'
import { AuthRepoProvider } from '@/features/account/AuthRepoProvider'
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider'
import { DataProvider } from '@/data/DataProvider'
import { OnboardingProvider } from '@/features/onboarding/OnboardingProvider'
import { IntakeProvider } from '@/features/intake/IntakeProvider'
import { createMemoryRepos, type MemoryMediaOptions, type MemoryRepos, type MemorySeed } from '@/data/repos/memory'
import { clearCacheOnOwnerChange, resetOwnerTracking, useCacheOwnerGuard } from '@/data/owner-cache'
import { TourHost } from '@/features/tour/TourHost'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { ToastProvider } from '@/ui/Toast'

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }

export interface RenderAppOptions {
  initialUrl?: string
  seed?: MemorySeed
  media?: MemoryMediaOptions
  /** Код, который принимает memory-auth (по умолчанию 123456). */
  authCode?: string
  /** Если задан, стартовый пользователь уже привязан к этому email. */
  authLinked?: string | null
  /** Дополнительные провайдеры поверх DataProvider (например IntakeProvider из Task 8). */
  extraProviders?: ComponentType<{ children: ReactNode }>[]
}

/**
 * Тестовый аналог DataGate: репозитории по id пользователя memory-auth и та же проверка владельца кэша.
 * Данные (seed) есть только у первого владельца; остальные начинают с пустого гардероба.
 */
function TestDataGate({ reposByOwner, makeRepos, children }: { reposByOwner: Map<string, MemoryRepos>; makeRepos: (ownerId: string) => MemoryRepos; children: ReactNode }) {
  const { session } = useAuth()
  const qc = useQueryClient()
  const ownerId = session?.user.id ?? null
  const ownerChecked = useCacheOwnerGuard(ownerId)
  const repos = useMemo(() => {
    if (!ownerId || !ownerChecked) return null
    clearCacheOnOwnerChange(qc, ownerId)
    let r = reposByOwner.get(ownerId)
    if (!r) {
      r = makeRepos(ownerId)
      reposByOwner.set(ownerId, r)
    }
    return r
  }, [ownerId, ownerChecked, qc, reposByOwner, makeRepos])
  if (!repos) return null
  return <DataProvider repos={repos}>{children}</DataProvider>
}

export async function renderApp(routes: Record<string, ComponentType<unknown>>, opts: RenderAppOptions = {}) {
  resetOwnerTracking()
  const auth = createMemoryAuth({ code: opts.authCode, linkedEmail: opts.authLinked ?? null })
  const initialOwner = auth.state.current!.id
  // У первого владельца префикс путей Storage остаётся 'me' (на него опираются тесты), у остальных — их id.
  const repos = createMemoryRepos({ ownerId: 'me', seed: opts.seed, media: opts.media })
  const reposByOwner = new Map<string, MemoryRepos>([[initialOwner, repos]])
  const makeRepos = (ownerId: string) => createMemoryRepos({ ownerId, media: opts.media })
  const reposFor = (ownerId: string) => reposByOwner.get(ownerId)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } } })
  const extras = opts.extraProviders ?? []
  const wrapper = ({ children }: { children: ReactNode }) => {
    const inner = extras.reduceRight<ReactNode>((acc, Provider) => <Provider>{acc}</Provider>, children)
    return (
      <SafeAreaProvider initialMetrics={metrics}>
        <ThemeProvider>
          <QueryClientProvider client={client}>
            <ToastProvider>
              <AuthRepoProvider repo={auth.repo}>
                <AuthProvider client={auth.client as never}>
                  <TestDataGate reposByOwner={reposByOwner} makeRepos={makeRepos}>
                    <OnboardingProvider>
                      <TourHost>
                        <IntakeProvider>{inner}</IntakeProvider>
                      </TourHost>
                    </OnboardingProvider>
                  </TestDataGate>
                </AuthProvider>
              </AuthRepoProvider>
            </ToastProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    )
  }
  const result = await renderRouter(routes, { initialUrl: opts.initialUrl ?? '/', wrapper })
  return { ...result, repos, reposFor, client, auth }
}
