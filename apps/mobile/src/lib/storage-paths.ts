const SAFE = /^[A-Za-z0-9_-]+$/

function assertId(id: string): string {
  if (!SAFE.test(id)) throw new Error(`invalid id for storage path: ${id}`)
  return id
}

export function itemImagePath(ownerId: string, itemId: string, imageId: string): string {
  return `${assertId(ownerId)}/items/${assertId(itemId)}/${assertId(imageId)}.jpg`
}

export function snapshotPath(ownerId: string, snapshotId: string): string {
  return `${assertId(ownerId)}/snapshots/${assertId(snapshotId)}.jpg`
}
