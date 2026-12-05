'use client'
import { useState } from 'react'
import { Chip } from '@/components/ui/Chip'
import { Placeholder } from '@/components/ui/Placeholder'
import { SectionHead } from '@/components/ui/SectionHead'
import { ARCHIVE_FILTERS, ARCHIVE_ITEMS, ARCHIVE_LABELS } from '@/content/archive'

export function Archive() {
  const [filter, setFilter] = useState<(typeof ARCHIVE_FILTERS)[number]>('all')
  return (
    <section id="archive" className="archive-section" aria-labelledby="archive-title">
      <SectionHead id="archive-title" className="archive-head" miniClassName="archive-mini" tag="02 / Archive" title="Your wardrobe, but visible." mini="A visual archive of what is already yours." />
      <div className="hand-note red-pencil">things I forgot I owned</div>
      <div className="control-row">
        {ARCHIVE_FILTERS.map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{ARCHIVE_LABELS[f]}</Chip>)}
      </div>
      <div className="scatter">
        {ARCHIVE_ITEMS.map((it) => {
          const dimmed = filter !== 'all' && it.category !== filter
          return (
            <div key={it.id} data-testid="archive-card" data-cat={it.category} data-dimmed={dimmed} className={`scatter-card ${it.slot}`} aria-hidden={dimmed}>
              <Placeholder visual={it} size="md" />
              <div className="cap">{it.label}</div>
            </div>
          )
        })}
        <div className="overlay-note">
          Search visually.<br />
          Remember faster.<br />
          Rediscover what is already yours.
        </div>
      </div>
    </section>
  )
}
