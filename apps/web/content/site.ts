export const SITE = { name: 'MEOWDROBE', contact: 'hello@vivie.club', year: 2026 } as const

export const NAV_LINKS: readonly { href: string; label: string; drawerLabel?: string }[] = [
  { href: '#looklab', label: 'Look Lab' },
  { href: '#archive', label: 'Archive' },
  { href: '#style', label: 'Style', drawerLabel: 'Style Memory' },
  { href: '#plan', label: 'Week' },
]

export const MARQUEE_ITEMS = ['MEOWDROBE', 'VISUAL CLOSET', 'OUTFIT SHUFFLE', 'STYLE MEMORY', "TODAY'S LOOK", 'WEATHER', 'OCCASION', 'YOUR TASTE', 'WEEK PLANNER'] as const
