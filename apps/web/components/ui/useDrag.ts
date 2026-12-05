'use client'
import { useCallback, useRef, useState, type PointerEvent } from 'react'

type Opts = { axis?: 'x' | 'y' | 'both'; onEnd?: (dx: number, dy: number) => void; persist?: boolean }

export function useDrag(opts: Opts = {}) {
  const { axis = 'both', onEnd, persist = true } = opts
  const start = useRef<{ x: number; y: number; bx: number; by: number } | null>(null)
  const [offset, setOffset] = useState({ dx: 0, dy: 0 })
  const [dragging, setDragging] = useState(false)

  const onPointerDown = useCallback((e: PointerEvent<HTMLElement>) => {
    start.current = { x: e.clientX, y: e.clientY, bx: offset.dx, by: offset.dy }
    setDragging(true)
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }, [offset])

  const onPointerMove = useCallback((e: PointerEvent<HTMLElement>) => {
    if (!start.current) return
    const dx = axis === 'y' ? 0 : start.current.bx + e.clientX - start.current.x
    const dy = axis === 'x' ? 0 : start.current.by + e.clientY - start.current.y
    setOffset({ dx, dy })
  }, [axis])

  const finish = useCallback(() => {
    if (!start.current) return
    const moved = { dx: offset.dx - start.current.bx, dy: offset.dy - start.current.by }
    start.current = null
    setDragging(false)
    onEnd?.(moved.dx, moved.dy)
    if (!persist) setOffset({ dx: 0, dy: 0 })
  }, [offset, onEnd, persist])

  const reset = useCallback(() => setOffset({ dx: 0, dy: 0 }), [])

  return { ...offset, dragging, reset, handlers: { onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish } }
}
