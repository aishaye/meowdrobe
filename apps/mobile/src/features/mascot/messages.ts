import type { MascotState } from './states'

/**
 * Все реплики кошки в одном месте. Голос: уверенная, модная, немного озорная подруга.
 * Без восклицательного энтузиазма, без вины, без критики тела, размера, денег или вкуса.
 */
export const MASCOT_LINES: Record<MascotState, string[]> = {
  sleeping: [],
  waking: ['Hm?'],
  idle: ["I'm around if you need me.", 'Your closet has potential.'],
  greeting: ["Finally, you're here. What are we wearing today?", 'Oh, it’s you. Good. What are we doing?'],
  selectingClothes: ["Let's start with the essentials. Which of these are already in your closet?"],
  organizing: ['An empty wardrobe? Not for long.'],
  photographing: ['Give me a clear shot. One piece, good light, plain background.'],
  processing: ['Let me cook.', 'Working on your look.'],
  success: ['This is a look.', 'Okay, this actually eats.', 'Into the closet it goes.'],
  celebrating: ['Saved. Iconic.', 'A whole week of looks? Iconic.'],
  curious: ["Not the vibe? Let's try another one.", "Fair. Let's make it work."],
  cold: ["We're layering today."],
  veryCold: ["Cute, but let's not freeze."],
  sunny: ['Sunglasses weather. Finally.'],
  rainy: ['Rain on the way. Plan around it.'],
  hot: ['Less layering, more breathing.'],
  planning: ['Plan the week, skip the morning panic.'],
  packing: ["We're going somewhere? Pack wisely."],
  social: ['Your bestie just styled you.'],
  error: ["Something's not quite right. Let's fix it."],
}

/** Предсказуемый выбор реплики (без случайности в рендере): по seed. */
export function lineFor(state: MascotState, seed = 0): string | null {
  const lines = MASCOT_LINES[state]
  if (!lines.length) return null
  return lines[Math.abs(seed) % lines.length]
}

export const ONBOARDING_INTRO = "Hi, I'm your new fashion bestie. Let's make getting dressed a little less complicated."
export const STARTER_DONE = 'Good taste. Those are in your closet now.'
export const ITEM_ADDED = 'Into the closet it goes.'
export const PHOTO_PROCESSING = 'Getting your piece ready.'
export const PHOTO_FAILED = "That didn't quite work. Let's try again."
export const OUTFIT_PROCESSING = ['Let me cook.', 'Working on your look.']
export const OUTFIT_SUCCESS = ['This is a look.', 'Okay, this actually eats.']
export const OUTFIT_REJECTED = "Not the vibe? Let's try another one."
export const OUTFIT_SAVED = 'Saved. Iconic.'

const NUM = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven']

/** Прогресс недели считается из реально сохранённых дней. */
export function planningLine(planned: number, total = 7): string {
  if (planned <= 0) return 'Plan the week, skip the morning panic.'
  if (planned >= total) return 'A whole week of looks? Iconic.'
  const left = total - planned
  const word = (n: number) => (NUM[n] ?? String(n))
  return `${word(planned)} ${planned === 1 ? 'day' : 'days'} styled. ${word(left)} more to go.`
}
