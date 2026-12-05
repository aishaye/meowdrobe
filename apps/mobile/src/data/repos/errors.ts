export class DbError extends Error {
  constructor(public code: string, message: string) {
    super(message)
  }
}

export class StorageDuplicateError extends Error {
  statusCode = '409'
  constructor() {
    super('The resource already exists')
  }
}

/** Postgres 23505, Storage 409 или «duplicate» в сообщении: объект уже создан (повтор после потерянного ответа). */
export function isDuplicateError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false
  const err = e as { code?: string; statusCode?: string | number; message?: string }
  return err.code === '23505' || String(err.statusCode ?? '') === '409' || /duplicate/i.test(err.message ?? '')
}
