import type { WeekDay } from './types'

/**
 * Демо недели на лендинге. Только здесь живут иллюстрации кошек в полных образах (Asset B):
 * они показывают стилизацию без фото людей. В приложении эти картинки не используются.
 */
export const WEEK: WeekDay[] = [
  { day: 'MON', info: 'WARM / CAMPUS', icon: '☼', temp: '27°', look: 'White top & flares', visual: { id: 'w1', label: 'Monday outfit: white top, blue flared jeans and a small bag', sticker: 'cat.books', tint: 'lilac', image: '/brand/week/outfit-01.webp' } },
  { day: 'TUE', info: 'COOL / DINNER', icon: '☁', temp: '12°', look: 'All-black dinner look', visual: { id: 'w2', label: 'Tuesday outfit: all-black leather look with flared trousers', sticker: 'cat.back-coat', tint: 'orchid', image: '/brand/week/outfit-02.webp' } },
  { day: 'WED', info: 'COLD / CITY', icon: '☁', temp: '8°', look: 'Faux fur & midi skirt', visual: { id: 'w3', label: 'Wednesday outfit: faux-fur stole, black midi skirt and boots', sticker: 'cat.beanie', tint: 'chrome', image: '/brand/week/outfit-03.webp' } },
  { day: 'THU', info: 'BREEZY / CITY', icon: '↝', temp: '16°', look: 'Chunky knit & boots', visual: { id: 'w4', label: 'Thursday outfit: chunky knit, grey jeans and boots', sticker: 'cat.coffee-walk', tint: 'pink', image: '/brand/week/outfit-04.webp' } },
  { day: 'FRI', info: 'COOL / MEETING', icon: '☁', temp: '14°', look: 'Leather jacket day', visual: { id: 'w5', label: 'Friday outfit: leather jacket and flared jeans', sticker: 'cat.laptop-headphones', tint: 'lilac', image: '/brand/week/outfit-05.webp' } },
  { day: 'SAT', info: 'CHILLY / ERRANDS', icon: '☁', temp: '13°', look: 'Pink faux-fur errands', visual: { id: 'w6', label: 'Saturday outfit: pink faux-fur stole with black flares', sticker: 'cat.shopping-bag', tint: 'orchid', image: '/brand/week/outfit-07.webp' } },
  { day: 'SUN', info: 'MILD / SLOW DAY', icon: '☼', temp: '22°', look: 'Hoodie & cargos', visual: { id: 'w7', label: 'Sunday outfit: purple hoodie and light cargo trousers', sticker: 'cat.sleeping', tint: 'chrome', image: '/brand/week/outfit-06.webp' } },
]
