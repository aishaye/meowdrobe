export interface TourStep {
  key: 'home' | 'closet' | 'plan' | 'style' | 'friends' | 'cat'
  title: string
  text: string
}

export const TOUR_STEPS: TourStep[] = [
  { key: 'home', title: 'Home', text: 'A quick look at your wardrobe: how many items, where they are, what you added recently.' },
  { key: 'closet', title: 'Closet', text: 'All your clothes with search and filters. Places live here too.' },
  { key: 'plan', title: 'Plan', text: 'Your week: an outfit for each day, with the forecast for your city.' },
  { key: 'style', title: 'Style', text: 'Generate a look from what you own, for the weather or at random.' },
  { key: 'friends', title: 'Friends', text: 'Challenges with friends. Your wardrobe stays private unless you share it.' },
  { key: 'cat', title: 'Your cat', text: 'She naps on your Today card. Tap her when you want an outfit, a plan or a hand with packing.' },
]

export function tourProgress(index: number): string {
  return `${index + 1} of ${TOUR_STEPS.length}`
}
