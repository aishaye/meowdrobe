/** Вписывает размер в квадрат `max` по длинной стороне, не увеличивая маленькие картинки. Целые пиксели. */
export function fitWithin(width: number, height: number, max: number): { width: number; height: number } {
  const long = Math.max(width, height)
  if (long <= max || long === 0) return { width, height }
  const k = max / long
  return { width: Math.round(width * k), height: Math.round(height * k) }
}
