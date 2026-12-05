'use client'
import { useState, type PointerEvent } from 'react'
import { Cta } from '@/components/ui/Cta'
import { Placeholder } from '@/components/ui/Placeholder'
import { useDrag } from '@/components/ui/useDrag'
import { HERO_CENTER, HERO_PIECES, HERO_TAPES } from '@/content/hero'
import type { Visual } from '@/content/types'

type PieceProps = { visual: Visual; size: string; slot: string; rot: number; isTop: boolean; onGrab: (id: string) => void }

function Piece({ visual, size, slot, rot, isTop, onGrab }: PieceProps) {
  const { dx, dy, dragging, handlers } = useDrag()
  return (
    <div
      data-testid="hero-piece"
      data-top={isTop}
      className={`piece ${size} ${slot} draggable${dragging ? ' dragging' : ''}`}
      style={{ transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)` }}
      {...handlers}
      onPointerDown={(e: PointerEvent<HTMLElement>) => { onGrab(visual.id); handlers.onPointerDown(e) }}
    >
      <Placeholder visual={visual} size="sm" />
    </div>
  )
}

export function Hero() {
  const [topId, setTopId] = useState<string | null>(null)
  return (
    <section id="top" className="hero" aria-labelledby="hero-title">
      <div className="hero-inner">
        <div>
          <div className="kicker">MEOWDROBE / PRIVATE BETA / MAXIMALIST CONCEPT</div>
          <h1 id="hero-title">See it. Style it. Wear more of it.</h1>
          <div className="hero-sub">
            <span className="pill">Outfit shuffle</span>
            <span className="pill">Visual closet</span>
            <Cta href="#stylequiz">Request access ↗</Cta>
          </div>
        </div>
        <div className="hero-stage interactive">
          {HERO_TAPES.map((t) => <div key={t.text} className={`tape ${t.cls}`}>{t.text}</div>)}
          <div className="collage">
            {HERO_PIECES.map(({ size, slot, rot, ...visual }) => (
              <Piece key={visual.id} visual={visual} size={size} slot={slot} rot={rot} isTop={topId === visual.id} onGrab={setTopId} />
            ))}
            <div className="center-card">
              <div className="center-top"><span>meowdrobe</span><span>FRI 16 OCT</span></div>
              <div className="center-photo"><Placeholder visual={HERO_CENTER} size="lg" priority /></div>
              <div className="center-copy">
                <strong>Wear this.</strong>
                BERLIN / CLASS / DINNER / LAYERED / NO HEELS
              </div>
            </div>
          </div>
          <div className="tape-note" style={{ right: 14, bottom: 68 }}>drag the pieces ↘</div>
        </div>
      </div>
    </section>
  )
}
