export const OFFLINE_COPY = "You're offline. Try again when you're back online"

interface ErrorLike {
  code?: string
  message?: string
}

/** Превращает любую ошибку (Error, объект Supabase/PostgREST, строку) в короткий текст для тоста. */
export function describeError(e: unknown): string {
  if (e === null || e === undefined) return 'Something went wrong'
  if (typeof e === 'string') return e
  const err = e as ErrorLike
  const message = typeof err.message === 'string' ? err.message : ''
  if (/network request failed|failed to fetch|network error/i.test(message)) return OFFLINE_COPY
  if (err.code === '23505') {
    if (/locations/.test(message)) return 'You already have a place with this name'
    return 'This already exists'
  }
  if (err.code === '42501') return "You don't have access to that"
  if (err.code === '23514') return 'Some of the values are not allowed'
  return message || 'Something went wrong'
}
