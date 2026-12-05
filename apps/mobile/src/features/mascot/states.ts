/**
 * Центральная система состояний кошки Meowdrobe.
 * Каждое состояние задаёт позу (из листа персонажа IMG_6421), анимацию, реплики, действия,
 * условие входа и выхода. Экран описывает контекст, а `resolveMascotState` выбирает ровно одно состояние
 * по приоритету: ошибка > обработка > короткая реакция > контекст экрана > покой.
 */
import type { WeatherKind } from '@/lib/weather'

export type MascotPose =
  | 'sleeping' | 'waking' | 'awake' | 'greeting' | 'hanger' | 'boxes' | 'camera' | 'laptop' | 'headphones'
  | 'happy' | 'stars' | 'curious' | 'confused' | 'blanket' | 'beanie' | 'sunglasses' | 'rainy' | 'relaxed'
  | 'books' | 'backpack' | 'heart'

/** Позиции в листе персонажа (ряд, позиция слева направо) — для сверки с IMG_6421. */
export const POSE_SOURCES: Record<MascotPose, { sheet: string; image: number }> = {
  sleeping: { sheet: 'R1 #6', image: require('../../../assets/mascot/sleeping.png') },
  waking: { sheet: 'R1 #8', image: require('../../../assets/mascot/waking.png') },
  awake: { sheet: 'R1 #5', image: require('../../../assets/mascot/awake.png') },
  greeting: { sheet: 'R1 #3', image: require('../../../assets/mascot/greeting.png') },
  hanger: { sheet: 'R3 #4', image: require('../../../assets/mascot/hanger.png') },
  boxes: { sheet: 'R2 #4', image: require('../../../assets/mascot/boxes.png') },
  camera: { sheet: 'R2 #6', image: require('../../../assets/mascot/camera.png') },
  laptop: { sheet: 'R2 #9', image: require('../../../assets/mascot/laptop.png') },
  headphones: { sheet: 'R1 #4', image: require('../../../assets/mascot/headphones.png') },
  happy: { sheet: 'R3 #7', image: require('../../../assets/mascot/happy.png') },
  stars: { sheet: 'R4 #8', image: require('../../../assets/mascot/stars.png') },
  curious: { sheet: 'R1 #9', image: require('../../../assets/mascot/curious.png') },
  confused: { sheet: 'R1 #7', image: require('../../../assets/mascot/confused.png') },
  blanket: { sheet: 'R3 #5', image: require('../../../assets/mascot/blanket.png') },
  beanie: { sheet: 'R4 #10', image: require('../../../assets/mascot/beanie.png') },
  sunglasses: { sheet: 'R2 #3', image: require('../../../assets/mascot/sunglasses.png') },
  rainy: { sheet: 'R3 #3', image: require('../../../assets/mascot/rainy.png') },
  relaxed: { sheet: 'R3 #1', image: require('../../../assets/mascot/relaxed.png') },
  books: { sheet: 'R2 #7', image: require('../../../assets/mascot/books.png') },
  backpack: { sheet: 'R4 #3', image: require('../../../assets/mascot/backpack.png') },
  heart: { sheet: 'R2 #8', image: require('../../../assets/mascot/heart.png') },
}

export type MascotState =
  | 'sleeping' | 'waking' | 'idle' | 'greeting' | 'selectingClothes' | 'organizing' | 'photographing'
  | 'processing' | 'success' | 'celebrating' | 'curious' | 'cold' | 'veryCold' | 'sunny' | 'rainy' | 'hot'
  | 'planning' | 'packing' | 'social' | 'error'

export type MascotAnimation = 'sleep' | 'breathe' | 'celebrate' | 'none'

export interface MascotStateDef {
  pose: MascotPose
  animation: MascotAnimation
  /** Что включает состояние. */
  entry: string
  /** Что его завершает. */
  exit: string
  /** Короткие реакции завершаются сами через `durationMs` и возвращают контекстное состояние. */
  durationMs?: number
}

export const MASCOT_STATES: Record<MascotState, MascotStateDef> = {
  sleeping: { pose: 'sleeping', animation: 'sleep', entry: 'Dashboard is idle (default on Home)', exit: 'User taps the cat' },
  waking: { pose: 'waking', animation: 'none', entry: 'User taps the sleeping cat', exit: 'Ends by itself, then Greeting', durationMs: 700 },
  idle: { pose: 'awake', animation: 'breathe', entry: 'No active task', exit: 'Any task, reaction or context change' },
  greeting: { pose: 'greeting', animation: 'breathe', entry: 'Onboarding intro, or the cat was woken on Home', exit: 'User picks an action or dismisses the bubble' },
  selectingClothes: { pose: 'hanger', animation: 'breathe', entry: 'Starter Wardrobe is open', exit: 'Selection confirmed or skipped' },
  organizing: { pose: 'boxes', animation: 'breathe', entry: 'Wardrobe is empty', exit: 'First item is added' },
  photographing: { pose: 'camera', animation: 'breathe', entry: 'Add clothing is open', exit: 'A photo is picked and processing starts' },
  processing: { pose: 'headphones', animation: 'breathe', entry: 'Photo is being prepared/saved, or an outfit is being generated', exit: 'The real result or error arrives' },
  success: { pose: 'happy', animation: 'celebrate', entry: 'An action succeeded (item added, outfit generated)', exit: 'Ends by itself', durationMs: 2600 },
  celebrating: { pose: 'stars', animation: 'celebrate', entry: 'Meaningful achievement (outfit saved, full week planned)', exit: 'Ends by itself, then Idle', durationMs: 3000 },
  curious: { pose: 'curious', animation: 'breathe', entry: 'Outfit rejected or help requested', exit: 'Next action' },
  cold: { pose: 'blanket', animation: 'breathe', entry: 'Real forecast is cold (≤10°)', exit: 'Weather changes or a task starts' },
  veryCold: { pose: 'beanie', animation: 'breathe', entry: 'Real forecast is very cold (≤0°)', exit: 'Weather changes or a task starts' },
  sunny: { pose: 'sunglasses', animation: 'breathe', entry: 'Real forecast is clear and mild or warm', exit: 'Weather changes or a task starts' },
  rainy: { pose: 'rainy', animation: 'breathe', entry: 'Real forecast has rain or snow', exit: 'Weather changes or a task starts' },
  hot: { pose: 'relaxed', animation: 'breathe', entry: 'Real forecast is hot (≥27°)', exit: 'Weather changes or a task starts' },
  planning: { pose: 'books', animation: 'breathe', entry: 'Weekly Planner is open', exit: 'User leaves the planner' },
  packing: { pose: 'backpack', animation: 'breathe', entry: 'Suitcase Mode is open', exit: 'User leaves Suitcase Mode' },
  social: { pose: 'heart', animation: 'breathe', entry: 'A founder styled the user or cheered a finished challenge on Friends', exit: 'User leaves the social screen' },
  error: { pose: 'confused', animation: 'none', entry: 'A recoverable error is shown', exit: 'User retries or dismisses' },
}

export type MascotScreen = 'dashboard' | 'onboarding' | 'starter' | 'closet' | 'intake' | 'generator' | 'planner' | 'suitcase' | 'friends' | 'help'
export type MascotReaction = 'success' | 'celebrating' | 'curious'

export interface MascotContext {
  screen: MascotScreen
  /** Ошибка, которую видит пользователь. */
  error?: boolean
  /** Идёт настоящая работа: фото или генерация образа. */
  processing?: 'photo' | 'outfit' | null
  /** Короткая реакция на событие (сама гаснет). */
  reaction?: MascotReaction | null
  /** Кошка на Home разбужена. */
  awake?: boolean
  waking?: boolean
  wardrobeEmpty?: boolean
  /** Только из настоящего прогноза; null — данных нет. */
  weather?: WeatherKind | null
  socialEvent?: boolean
}

const WEATHER_STATE: Partial<Record<WeatherKind, MascotState>> = { veryCold: 'veryCold', cold: 'cold', rainy: 'rainy', sunny: 'sunny', hot: 'hot' }

export function resolveMascotState(ctx: MascotContext): MascotState {
  if (ctx.error) return 'error'
  if (ctx.processing) return 'processing'
  if (ctx.reaction) return ctx.reaction
  switch (ctx.screen) {
    case 'dashboard':
      if (ctx.waking) return 'waking'
      return ctx.awake ? 'greeting' : 'sleeping'
    case 'onboarding':
      return 'greeting'
    case 'starter':
      return 'selectingClothes'
    case 'closet':
      return ctx.wardrobeEmpty ? 'organizing' : 'idle'
    case 'intake':
      return 'photographing'
    case 'generator':
      return (ctx.weather && WEATHER_STATE[ctx.weather]) || 'idle'
    case 'planner':
      return 'planning'
    case 'suitcase':
      return 'packing'
    case 'friends':
      return ctx.socialEvent ? 'social' : 'idle'
    case 'help':
      return 'curious'
  }
}

/** Поза состояния; у обработки поза зависит от того, что именно обрабатывается. */
export function poseFor(state: MascotState, ctx?: Pick<MascotContext, 'processing'>): MascotPose {
  if (state === 'processing' && ctx?.processing === 'photo') return 'laptop'
  return MASCOT_STATES[state].pose
}
