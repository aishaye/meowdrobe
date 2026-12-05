import type { Energy, Lie, Priority } from '@/lib/archetype'

export const QUIZ_STEPS = {
  energy: {
    number: '01',
    question: 'Select the visual energy that anchors your current rotation.',
    options: [
      { value: 'archival', title: 'Archival / Indie Sleaze', sub: 'references / attitude / lived-in' },
      { value: 'minimal', title: 'Strict Minimalist', sub: 'clean / controlled / exact' },
      { value: 'techno', title: 'Avant-Garde / Techno', sub: 'future / tension / edge' },
      { value: 'maximal', title: 'Eclectic Maximalist', sub: 'layers / texture / instinct' },
    ] satisfies { value: Energy; title: string; sub: string }[],
  },
  lie: {
    number: '02',
    question: 'What is the biggest lie sitting in your physical closet right now?',
    options: [
      { value: 'nothing', title: '“I have absolutely nothing to wear.”', sub: 'full closet / zero outfits' },
      { value: 'later', title: '“I will definitely wear this piece next month.”', sub: 'the tag is still on it' },
      { value: 'remember', title: '“I remember exactly where all my clothes are.”', sub: 'buried in piles' },
    ] satisfies { value: Lie; title: string; sub: string }[],
  },
  priority: {
    number: '03',
    question: 'When your closet is fully digitized, what is the priority?',
    options: [
      { value: 'styling', kicker: '01 / AI STYLING', title: 'Automate my morning outfit matching.', sub: 'weather + plans + what you own' },
      { value: 'archive', kicker: '02 / CLEAN ORGANIZATION', title: 'Build an archive so I know what I own.', sub: 'visual memory + wardrobe map' },
    ] satisfies { value: Priority; kicker: string; title: string; sub: string }[],
  },
} as const

export const QUIZ_COPY = {
  tag: '05 / STYLE PLACEMENT',
  heading: 'What does your wardrobe say about you?',
  batchDefault: 'Batch 01 · 5,000 curator places',
  batchClaimed: (taken: number, cap: number) => `Batch 01 · ${taken.toLocaleString('en-US')} of ${cap.toLocaleString('en-US')} places claimed`,
  consent: 'I agree to receive Meowdrobe beta updates by email. See Privacy Policy.',
  submit: 'Secure my spot in Batch 01',
  loading: ['DIGITIZING ARCHIVE…', 'READING YOUR ROTATION…'],
  verdictKicker: 'THE VERDICT IS READY.',
  archetypeLabel: 'YOUR ARCHETYPE',
  position: (batch: number, position: number) => `You're in Batch ${String(batch).padStart(2, '0')}. Position #${position}.`,
  existing: (position: number) => `You were already in. Position #${position}.`,
  inbox: 'Check your inbox.',
  errorGeneric: 'Something glitched. Your answers are safe.',
  errorRate: 'Too many tries, take a breath and retry in a bit.',
  retry: 'Retry',
  emailKicker: 'LAST STEP',
  emailHint: 'Enter a valid email address.',
  consentHint: 'Tick the box to continue.',
  emailHeading: 'Where should the verdict go?',
  mobileCta: 'TAKE THE STYLE PLACEMENT ↗',
} as const
