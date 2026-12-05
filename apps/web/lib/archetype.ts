export const ENERGY = ['archival', 'minimal', 'techno', 'maximal'] as const
export const LIE = ['nothing', 'later', 'remember'] as const
export const PRIORITY = ['styling', 'archive'] as const

export type Energy = (typeof ENERGY)[number]
export type Lie = (typeof LIE)[number]
export type Priority = (typeof PRIORITY)[number]
export type ArchetypeKey = Energy

export const ARCHETYPES: Record<Energy, { name: string; copy: string }> = {
  archival: {
    name: 'Archival Curator',
    copy: 'You keep pieces because they carry references, eras, and stories — even when only a fraction of the wardrobe is in heavy rotation.',
  },
  minimal: {
    name: 'Precision Editor',
    copy: 'You want fewer decisions, cleaner combinations, and a wardrobe where every piece earns its place.',
  },
  techno: {
    name: 'Future Constructor',
    copy: 'You dress through contrast, silhouette, and experimentation — your wardrobe works best as a system you can remix.',
  },
  maximal: {
    name: 'Eclectic Collector',
    copy: 'You build looks through layering, texture, and instinct. More options are good — as long as they are visible and usable.',
  },
}

export function computeArchetype(energy: string): ArchetypeKey {
  if ((ENERGY as readonly string[]).includes(energy)) return energy as Energy
  throw new Error(`Unknown energy value: ${energy}`)
}
