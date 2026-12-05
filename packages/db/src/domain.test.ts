import { describe, it, expect } from 'vitest'
import { CATEGORIES, LOCATION_KINDS, AVAILABILITY, categorySchema, locationNameSchema } from './domain'

describe('domain constants', () => {
  it('lists the eight brief categories in order', () => {
    expect(CATEGORIES).toEqual(['tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'bags', 'accessories', 'other'])
  })
  it('lists location kinds and availability states from the migration', () => {
    expect(LOCATION_KINDS).toEqual(['wardrobe', 'suitcase', 'room', 'storage', 'other'])
    expect(AVAILABILITY).toEqual(['available', 'packed', 'left_behind', 'unavailable'])
  })
  it('rejects unknown category', () => {
    expect(categorySchema.safeParse('hats').success).toBe(false)
    expect(categorySchema.safeParse('shoes').success).toBe(true)
  })
  it('trims and bounds location names like the DB check (1..60)', () => {
    expect(locationNameSchema.parse('  Berlin apartment ')).toBe('Berlin apartment')
    expect(locationNameSchema.safeParse('   ').success).toBe(false)
    expect(locationNameSchema.safeParse('x'.repeat(61)).success).toBe(false)
  })
})
