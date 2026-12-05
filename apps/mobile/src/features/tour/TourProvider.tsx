import { createContext, useCallback, useContext, useMemo, useRef, useState, type PropsWithChildren, type RefObject } from 'react'
import { TOUR_STEPS } from '@/lib/tour'

export interface TargetRect {
  x: number
  y: number
  width: number
  height: number
}

interface Measurable {
  measureInWindow?: (cb: (x: number, y: number, width: number, height: number) => void) => void
}

interface TourApi {
  /** Индекс активного шага или null. */
  active: number | null
  /** Запускался ли тур в этой сессии процесса. */
  shownThisSession: boolean
  /** Тур на паузе: Home закрыт листом или другим экраном. Шаг сохраняется, оверлей скрыт. */
  paused: boolean
  setPaused: (v: boolean) => void
  start: () => void
  next: () => void
  /** Skip и тап мимо. Вызывает onEnd. Повторный вызов ничего не делает. */
  skip: () => void
  registerTarget: (key: string, rect: TargetRect | null) => void
  registerRef: (key: string, ref: RefObject<Measurable | null> | null) => void
  /** Заново измеряет цель по её ref и обновляет прямоугольник. */
  measure: (key: string) => void
  getTarget: (key: string) => TargetRect | null
}

const Ctx = createContext<TourApi | null>(null)

const same = (a: TargetRect | undefined, b: TargetRect) => !!a && a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height

export function TourProvider({ children, onEnd }: PropsWithChildren<{ onEnd?: (reason: 'done' | 'skipped') => void }>) {
  const [active, setActiveState] = useState<number | null>(null)
  const activeRef = useRef<number | null>(null)
  const [shownThisSession, setShown] = useState(false)
  const [paused, setPaused] = useState(false)
  const [rects, setRects] = useState<Record<string, TargetRect>>({})
  const refs = useRef(new Map<string, RefObject<Measurable | null>>())

  const setActive = useCallback((v: number | null) => {
    activeRef.current = v
    setActiveState(v)
  }, [])
  const start = useCallback(() => {
    // Повторный запуск при идущем туре (двойной Replay) не сбрасывает шаг.
    if (activeRef.current !== null) return
    setShown(true)
    setActive(0)
  }, [setActive])
  const end = useCallback(
    (reason: 'done' | 'skipped') => {
      if (activeRef.current === null) return
      setActive(null)
      onEnd?.(reason)
    },
    [onEnd, setActive],
  )
  const next = useCallback(() => {
    const i = activeRef.current
    if (i === null) return
    if (i + 1 >= TOUR_STEPS.length) end('done')
    else setActive(i + 1)
  }, [end, setActive])
  const skip = useCallback(() => end('skipped'), [end])
  const registerTarget = useCallback((key: string, rect: TargetRect | null) => {
    setRects((prev) => {
      if (!rect) {
        if (!(key in prev)) return prev
        const { [key]: _drop, ...rest } = prev
        return rest
      }
      return same(prev[key], rect) ? prev : { ...prev, [key]: rect }
    })
  }, [])
  const registerRef = useCallback((key: string, ref: RefObject<Measurable | null> | null) => {
    if (ref) refs.current.set(key, ref)
    else refs.current.delete(key)
  }, [])
  const measure = useCallback(
    (key: string) => {
      refs.current.get(key)?.current?.measureInWindow?.((x, y, width, height) => {
        if (width > 0 && height > 0) registerTarget(key, { x, y, width, height })
      })
    },
    [registerTarget],
  )
  const getTarget = useCallback((key: string) => rects[key] ?? null, [rects])

  const api = useMemo(
    () => ({ active, shownThisSession, paused, setPaused, start, next, skip, registerTarget, registerRef, measure, getTarget }),
    [active, shownThisSession, paused, start, next, skip, registerTarget, registerRef, measure, getTarget],
  )
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useTour(): TourApi {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useTour must be used inside TourProvider')
  return ctx
}
