'use client'
import { useCallback, useState } from 'react'
import { Placeholder } from '@/components/ui/Placeholder'
import { useDrag } from '@/components/ui/useDrag'
import type { Visual } from '@/content/types'

function TopCard({ visual, onFling }: { visual: Visual; onFling: (dir: 1 | -1) => void }) {
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0)
  const { dx, dragging, handlers } = useDrag({
    axis: 'x',
    persist: false,
    onEnd: (moved) => {
      if (leaving === 0 && Math.abs(moved) > 80) { const dir = moved > 0 ? 1 : -1; setLeaving(dir); setTimeout(() => onFling(dir), 220) }
    },
  })
  const x = leaving ? leaving * 560 : dx
  const moving = dragging || leaving !== 0
  const cls = ['item-card', dragging ? 'dragging' : '', dx < -24 ? 'show-left' : '', dx > 24 ? 'show-right' : ''].filter(Boolean).join(' ')
  return (
    <div
      data-testid="swipe-card"
      className={cls}
      style={moving ? { transform: `translate(${18 + x}px, 18px) rotate(${2.2 + x / 18}deg)`, opacity: leaving ? 0 : 1 } : undefined}
      {...handlers}
    >
      <div className="item-photo"><Placeholder visual={visual} size="lg" /></div>
      <div className="item-card-tag">{visual.label}</div>
      <div className="swipe-direction swipe-left" aria-hidden="true">SKIP</div>
      <div className="swipe-direction swipe-right" aria-hidden="true">KEEP</div>
    </div>
  )
}

export function SwipeStack({ items }: { items: Visual[] }) {
  const [queue, setQueue] = useState(items)
  const rotate = useCallback(() => setQueue((q) => [...q.slice(1), q[0]]), [])
  const visible = queue.slice(0, 3)
  return (
    <div className="item-swipe-wrap">
      <div className="item-swipe-info">
        <div><span className="paper-label">swipe / keep / skip</span></div>
        <p className="item-swipe-copy">Keep the pieces that feel like you.</p>
        <p className="item-swipe-meta">Drag the card left or right — or use the buttons.</p>
        <div className="swipe-instruction">
          <div className="swipe-controls">
            <button type="button" className="swipe-action skip" onClick={rotate}>← Skip</button>
            <button type="button" className="swipe-action keep" onClick={rotate}>Keep →</button>
          </div>
        </div>
      </div>
      <div className="item-stack-shell">
        <div className="item-stack">
          {[...visible].reverse().map((v, i) => {
            const depth = visible.length - 1 - i
            if (depth === 0) return <TopCard key={v.id} visual={v} onFling={rotate} />
            return (
              <div key={v.id} data-testid="swipe-card" className="item-card" aria-hidden="true">
                <div className="item-photo"><Placeholder visual={v} size="lg" /></div>
                <div className="item-card-tag">{v.label}</div>
              </div>
            )
          })}
        </div>
        <div className="drag-guide">drag card</div>
      </div>
    </div>
  )
}
