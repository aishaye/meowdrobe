'use client'
import { useEffect, useRef, useState } from 'react'
import { Placeholder } from '@/components/ui/Placeholder'
import { SectionHead } from '@/components/ui/SectionHead'
import { useReducedMotion } from '@/components/ui/useReducedMotion'
import { OUTFITS } from '@/content/outfits'

const SLOTS = ['top', 'layer', 'bottom', 'shoes', 'bag'] as const

export function StyleMemory() {
  const [index, setIndex] = useState(0)
  const [fading, setFading] = useState(false)
  const [paused, setPaused] = useState(false)
  const reduced = useReducedMotion()
  const outfit = OUTFITS[index]

  const fadingRef = useRef(false)
  const advance = () => {
    if (fadingRef.current) return
    fadingRef.current = true
    setFading(true)
    setTimeout(() => { setIndex((i) => (i + 1) % OUTFITS.length); setFading(false); fadingRef.current = false }, 180)
  }

  useEffect(() => {
    if (reduced || paused) return
    const t = setInterval(advance, 2600)
    return () => clearInterval(t)
  }, [reduced, paused])

  return (
    <section id="style" className="style-section" aria-labelledby="style-title">
      <SectionHead id="style-title" className="style-head" miniClassName="style-mini" tag="03 / Style Memory" title="Your taste stays yours." mini="Watch the outfit change without losing your own style." />
      <div className="randomizer-demo" onPointerEnter={(e) => { if (e.pointerType === 'mouse') setPaused(true) }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setPaused(false) }}>
        <div className="outfit-stage">
          {outfit.items.map((item, i) => (
            <div key={item.id} className={`outfit-piece ${SLOTS[i]}${fading ? ` fading ${i % 2 ? 'down' : 'up'}` : ''}`}>
              <Placeholder visual={item} size="md" />
            </div>
          ))}
          <div className="look-stamp">
            <strong data-testid="outfit-name">{outfit.name}</strong>
            <small>{outfit.weather} / {outfit.occasion}</small>
          </div>
        </div>
        <div className="randomizer-controls">
          <div><span className="paper-label">your taste stays yours</span></div>
          <div className="randomizer-note hand-note">same wardrobe, styled differently</div>
          <dl className="randomizer-rows">
            {SLOTS.map((s, i) => (
              <div key={s} className="randomizer-row"><dt>{s}</dt><dd>{String(i + 1).padStart(2, '0')}</dd></div>
            ))}
          </dl>
          <button type="button" className="randomizer-play" onClick={advance}>Randomize look ↻</button>
        </div>
      </div>
    </section>
  )
}
