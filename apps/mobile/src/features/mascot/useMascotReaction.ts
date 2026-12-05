import { useCallback, useEffect, useRef, useState } from 'react'
import { MASCOT_STATES, type MascotReaction } from './states'

/**
 * Короткая реакция кошки (success / celebrating / curious) с сообщением.
 * success и celebrating гаснут сами (durationMs состояния), curious держится до следующего действия.
 */
export function useMascotReaction() {
  const [reaction, setReaction] = useState<{ kind: MascotReaction; message: string | null } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setReaction(null)
  }, [])

  const react = useCallback((kind: MascotReaction, message: string | null = null, then?: () => void) => {
    if (timer.current) clearTimeout(timer.current)
    setReaction({ kind, message })
    const ms = MASCOT_STATES[kind].durationMs
    timer.current = ms
      ? setTimeout(() => {
          timer.current = null
          setReaction(null)
          then?.()
        }, ms)
      : null
  }, [])

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  return { reaction: reaction?.kind ?? null, reactionMessage: reaction?.message ?? null, react, clear }
}
