'use client'
import { useEffect, useState } from 'react'
import { QUIZ_COPY } from '@/content/quiz'

export function MobileQuizCta() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const target = document.getElementById('stylequiz')
    if (!target || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setHidden(e.isIntersecting), { threshold: 0.1 })
    io.observe(target)
    return () => io.disconnect()
  }, [])
  return (
    <a href="#stylequiz" className="quiz-mobile-cta-v15" aria-hidden={hidden} tabIndex={hidden ? -1 : 0}>
      {QUIZ_COPY.mobileCta}
    </a>
  )
}
