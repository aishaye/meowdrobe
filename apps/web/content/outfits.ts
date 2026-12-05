import type { Outfit, Visual } from './types'
const v = (id: string, label: string, category: Visual['category'], sticker: Visual['sticker'], tint: Visual['tint']): Visual => ({ id, label, category, sticker, tint })

export const OUTFITS: Outfit[] = [
  { name: 'Rain / Class', weather: '12°C · Rain', occasion: 'Class → Dinner', items: [
    v('o1t', 'Top / 001', 'tops', 'icon.hanger', 'lilac'), v('o1l', 'Layer / 006', 'layers', 'cat.back-coat', 'chrome'),
    v('o1b', 'Bottom / 011', 'bottoms', 'icon.clothes', 'orchid'), v('o1s', 'Shoes / 029', 'shoes', 'icon.star', 'pink'), v('o1g', 'Bag / 015', 'bags', 'icon.bag', 'lilac') ] },
  { name: 'Clear / Studio', weather: '15°C · Clear', occasion: 'Studio', items: [
    v('o2t', 'Top / 018', 'tops', 'cat.hands-hips', 'orchid'), v('o2l', 'Layer / 022', 'layers', 'cat.cap-blanket', 'lilac'),
    v('o2b', 'Bottom / 041', 'bottoms', 'icon.hanger', 'chrome'), v('o2s', 'Shoes / 055', 'shoes', 'cat.run-bag', 'pink'), v('o2g', 'Bag / 033', 'bags', 'cat.shopping-bag', 'orchid') ] },
  { name: 'Night / Dinner', weather: '10°C · Night', occasion: 'Dinner', items: [
    v('o3t', 'Top / 047', 'tops', 'cat.sparkle-arms', 'chrome'), v('o3l', 'Layer / 022', 'layers', 'cat.cap-blanket', 'lilac'),
    v('o3b', 'Bottom / 011', 'bottoms', 'icon.clothes', 'orchid'), v('o3s', 'Shoes / 029', 'shoes', 'icon.star', 'pink'), v('o3g', 'Bag / 033', 'bags', 'cat.shopping-bag', 'lilac') ] },
]
