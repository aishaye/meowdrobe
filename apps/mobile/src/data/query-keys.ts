export const qk = {
  locations: ['locations'] as const,
  items: ['items'] as const,
  item: (id: string) => ['items', id] as const,
  snapshots: ['snapshots'] as const,
  snapshot: (id: string) => ['snapshots', id] as const,
  outfits: ['outfits'] as const,
  outfit: (id: string) => ['outfits', id] as const,
  profile: ['profile'] as const,
  signedUrl: (path: string) => ['signed-url', path] as const,
  forecast: (lat: number, lon: number) => ['forecast', lat, lon] as const,
}
