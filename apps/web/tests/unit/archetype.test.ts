import { describe, it, expect } from 'vitest'
import { computeArchetype, ARCHETYPES } from '@/lib/archetype'

describe('computeArchetype', () => {
  it.each([
    ['archival', 'Archival Curator'],
    ['minimal', 'Precision Editor'],
    ['techno', 'Future Constructor'],
    ['maximal', 'Eclectic Collector'],
  ])('%s → %s', (energy, name) => {
    const key = computeArchetype(energy)
    expect(ARCHETYPES[key].name).toBe(name)
  })

  it('throws on unknown energy', () => {
    expect(() => computeArchetype('vintage')).toThrow(/unknown energy/i)
  })
})
