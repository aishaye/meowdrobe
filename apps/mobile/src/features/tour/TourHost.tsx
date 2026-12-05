import { useCallback, type PropsWithChildren } from 'react'
import { useOnboarding } from '@/features/onboarding/OnboardingProvider'
import { TourOverlay } from '@/features/tour/TourOverlay'
import { TourProvider } from '@/features/tour/TourProvider'
import { describeError } from '@/lib/errors'
import { useToast } from '@/ui/Toast'

/**
 * Связывает тур с онбордингом: конец тура (Done, Skip, тап мимо) отмечает профиль завершённым,
 * а ошибка (например, нет сети) показывается тостом, а не глотается.
 * Общий для приложения (app/_layout.tsx) и тестовой обвязки (renderApp). Нужен внутри
 * OnboardingProvider и ToastProvider.
 */
export function TourHost({ children }: PropsWithChildren) {
  const { complete } = useOnboarding()
  const toast = useToast()
  const onEnd = useCallback(() => {
    complete().catch((e) => toast.show({ message: describeError(e) }))
  }, [complete, toast])
  return (
    <TourProvider onEnd={onEnd}>
      {children}
      <TourOverlay />
    </TourProvider>
  )
}
