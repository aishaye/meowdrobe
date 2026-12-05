import type { ItemSource } from '@meowdrobe/db'
import { createContext, useCallback, useContext, useMemo, useRef, useState, type PropsWithChildren } from 'react'
import { useRepos } from '@/data/DataProvider'
import type { PickedImage, PreparedImage } from '@/data/types'

export type IntakeMode = 'single' | 'batch' | 'snapshot'

export interface IntakeSession {
  mode: IntakeMode
  /** Для single без фото и для вещи из снимка массив пустой. */
  images: PickedImage[]
  index: number
  saved: number
  source: ItemSource
  sourceSnapshotId: string | null
  defaultLocationId: string | null
}

export interface IntakeApi {
  session: IntakeSession | null
  start: (s: Omit<IntakeSession, 'index' | 'saved'>) => void
  current: () => PickedImage | null
  /** Текущая карточка сохранена: счётчик +1, переход к следующей. */
  advance: () => void
  /** Текущая карточка пропущена: переход к следующей без счётчика. */
  skip: () => void
  finish: () => void
  /** Сжатие с кэшем по uri: вызывается заранее для следующей карточки. */
  getPrepared: (img: PickedImage) => Promise<PreparedImage>
}

const IntakeContext = createContext<IntakeApi | null>(null)

export function IntakeProvider({ children }: PropsWithChildren) {
  const { media } = useRepos()
  const [session, setSession] = useState<IntakeSession | null>(null)
  const prepared = useRef(new Map<string, Promise<PreparedImage>>())

  const start = useCallback<IntakeApi['start']>((s) => {
    prepared.current.clear()
    setSession({ ...s, index: 0, saved: 0 })
  }, [])
  const current = useCallback(() => (session ? session.images[session.index] ?? null : null), [session])
  const leave = (s: IntakeSession) => {
    const uri = s.images[s.index]?.uri
    if (uri) prepared.current.delete(uri)
  }
  const advance = useCallback(() => setSession((s) => {
    if (!s) return s
    leave(s)
    return { ...s, index: s.index + 1, saved: s.saved + 1 }
  }), [])
  const skip = useCallback(() => setSession((s) => {
    if (!s) return s
    leave(s)
    return { ...s, index: s.index + 1 }
  }), [])
  const finish = useCallback(() => {
    prepared.current.clear()
    setSession(null)
  }, [])
  const getPrepared = useCallback(
    (img: PickedImage) => {
      const cached = prepared.current.get(img.uri)
      if (cached) return cached
      const p = media.prepare(img).catch((e: unknown) => {
        prepared.current.delete(img.uri)
        throw e
      })
      prepared.current.set(img.uri, p)
      return p
    },
    [media],
  )

  const api = useMemo<IntakeApi>(() => ({ session, start, current, advance, skip, finish, getPrepared }), [session, start, current, advance, skip, finish, getPrepared])
  return <IntakeContext.Provider value={api}>{children}</IntakeContext.Provider>
}

export function useIntake(): IntakeApi {
  const ctx = useContext(IntakeContext)
  if (!ctx) throw new Error('useIntake must be used inside IntakeProvider')
  return ctx
}
