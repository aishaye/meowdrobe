import { fitWithin } from '@/lib/image-size'

test('scales the long side down to max and keeps the ratio', () => {
  expect(fitWithin(3000, 4000, 1600)).toEqual({ width: 1200, height: 1600 })
  expect(fitWithin(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 })
})

test('does not upscale small images and tolerates zero', () => {
  expect(fitWithin(800, 600, 1600)).toEqual({ width: 800, height: 600 })
  expect(fitWithin(0, 0, 1600)).toEqual({ width: 0, height: 0 })
})
