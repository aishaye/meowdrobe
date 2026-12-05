'use client'
import { useEffect, useState } from 'react'
export function useWaitlistCount(): { taken: number; cap: number } | null {
  const [data, setData] = useState<{ taken: number; cap: number } | null>(null)
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/waitlist/count', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && typeof j.taken === 'number' && typeof j.cap === 'number') setData(j) })
      .catch(() => {})
    return () => ctrl.abort()
  }, [])
  return data
}
