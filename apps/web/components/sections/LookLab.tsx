'use client'
import { useState } from 'react'
import { Chip } from '@/components/ui/Chip'
import { Cta } from '@/components/ui/Cta'
import { Placeholder } from '@/components/ui/Placeholder'
import { SectionHead } from '@/components/ui/SectionHead'
import { SwipeStack } from '@/components/sections/SwipeStack'
import { LOOKS, MOODS, SWIPE_ITEMS } from '@/content/looks'

export function LookLab() {
  const [mood, setMood] = useState<(typeof MOODS)[number]>('Clean')
  const [mainId, setMainId] = useState(LOOKS[0].id)
  const [saved, setSaved] = useState(false)
  const main = LOOKS.find((l) => l.id === mainId) ?? LOOKS[0]

  const shuffle = () => {
    const i = LOOKS.findIndex((l) => l.id === mainId)
    const next = LOOKS[(i + 1) % LOOKS.length]
    setMainId(next.id); setMood(next.mood); setSaved(false)
  }

  const pickMood = (m: (typeof MOODS)[number]) => {
    if (m === 'Maximal') { shuffle(); setMood('Maximal'); return }
    const look = LOOKS.find((l) => l.mood === m)
    setMood(m)
    if (look) { setMainId(look.id); setSaved(false) }
  }

  return (
    <section id="looklab" className="looklab" aria-labelledby="looklab-title">
      <SectionHead id="looklab-title" className="lab-head" miniClassName="lab-mini" tag="01 / Look Lab" title="One wardrobe. More looks." mini="Tap a mood. Tap a look. Shuffle again. Choose by eye." />
      <div className="control-row">
        {MOODS.map((m) => <Chip key={m} active={mood === m} onClick={() => pickMood(m)}>{m}</Chip>)}
        <Chip onClick={shuffle}>Shuffle ↻</Chip>
      </div>
      <div className="lab-grid">
        <div className="focus-look" data-testid="main-look">
          <div className="look-label">
            <span>{main.weather}</span>
            <span>{main.occasion}</span>
            <span data-testid="look-mood">{main.mood}</span>
          </div>
          <div className="main-look"><Placeholder visual={main.visual} size="lg" /></div>
          <div className="look-bottom">
            <div>
              <strong>{main.title}</strong>
              <div className="tag">{main.id} / Saved-ready</div>
            </div>
            <Cta variant="ghost" onClick={() => setSaved((s) => !s)}>{saved ? 'Saved ✓' : 'Save look'}</Cta>
          </div>
        </div>
        <div>
          <div className="tile-panel">
            {LOOKS.map((l) => (
              <button
                key={l.id}
                type="button"
                data-testid="mini-look"
                className={`mini-card${l.id === mainId ? ' selected' : ''}`}
                onClick={() => { setMainId(l.id); setMood(l.mood); setSaved(false) }}
                aria-label={`${l.id} ${l.title}`}
                aria-pressed={l.id === mainId}
              >
                <Placeholder visual={l.visual} size="md" />
                <div className="mini-name">{l.id}</div>
              </button>
            ))}
          </div>
        </div>
      </div>
      <SwipeStack items={SWIPE_ITEMS} />
    </section>
  )
}
