export const COLORS = ['black', 'white', 'grey', 'beige', 'brown', 'red', 'pink', 'orange', 'yellow', 'green', 'blue', 'purple', 'multi'] as const
export type ColorSlug = (typeof COLORS)[number]

export const COLOR_LABELS: Record<ColorSlug, string> = {
  black: 'Black',
  white: 'White',
  grey: 'Grey',
  beige: 'Beige',
  brown: 'Brown',
  red: 'Red',
  pink: 'Pink',
  orange: 'Orange',
  yellow: 'Yellow',
  green: 'Green',
  blue: 'Blue',
  purple: 'Purple',
  multi: 'Multicolour',
}

export function colorLabel(slug: string | null): string | null {
  if (!slug) return null
  return (COLOR_LABELS as Record<string, string>)[slug] ?? slug
}
