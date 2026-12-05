export interface OutfitFormValue {
  name: string
  notes: string
  itemIds: string[]
}

export type ValidOutfit = { name: string; notes: string | null; itemIds: string[] }

export function validateOutfit(v: OutfitFormValue, availableItemIds: string[]): { ok: true; data: ValidOutfit } | { ok: false; error: string } {
  const itemIds = [...new Set(v.itemIds)]
  if (itemIds.length === 0) return { ok: false, error: 'Pick at least one item' }
  const known = new Set(availableItemIds)
  if (itemIds.some((id) => !known.has(id))) return { ok: false, error: "Some items are no longer in your wardrobe. Pick them again" }
  const name = v.name.trim()
  if (name.length > 60) return { ok: false, error: 'Keep the name under 60 characters' }
  return { ok: true, data: { name, notes: v.notes.trim() || null, itemIds } }
}
