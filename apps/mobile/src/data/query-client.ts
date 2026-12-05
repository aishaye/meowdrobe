import { QueryClient, focusManager } from '@tanstack/react-query'
import { AppState } from 'react-native'
import { PERSIST_MAX_AGE_MS } from './persist'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1, gcTime: PERSIST_MAX_AGE_MS },
  },
})

// В RN нет событий фокуса окна: возврат приложения из фона считаем фокусом, чтобы запросы обновлялись.
focusManager.setEventListener((handleFocus) => {
  const sub = AppState.addEventListener('change', (state) => handleFocus(state === 'active'))
  return () => sub.remove()
})
