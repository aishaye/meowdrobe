export type LegalSection = { heading: string; body: string[] }
export type LegalDoc = { title: string; updated: string; intro: string; sections: LegalSection[] }

export const PRIVACY: LegalDoc = {
  title: 'Privacy Policy',
  updated: '2026-10-20',
  intro: 'This is a draft. Meowdrobe must review it with a lawyer before public launch.',
  sections: [
    { heading: 'What we collect', body: [
      'When you join the waitlist we store your email address, your three quiz answers, the resulting archetype, the time you gave consent, a salted hash of your IP address and your browser user agent string.',
      'We do not use cookies for tracking. Vercel Analytics counts page views without cookies or personal identifiers.',
    ] },
    { heading: 'Why we collect it', body: [
      'To keep your place in the private beta queue, to send beta updates you asked for, and to prevent abuse of the signup form.',
    ] },
    { heading: 'Where it lives', body: [
      'Data is stored in a Supabase Postgres database and processed on Vercel infrastructure. Welcome emails, when enabled, are sent through Resend.',
    ] },
    { heading: 'How long we keep it', body: [
      'Until the private beta ends or until you ask us to remove you, whichever comes first.',
    ] },
    { heading: 'Your choices', body: [
      'Email hello@vivie.club to see, correct or delete what we hold about you. We answer within 30 days.',
    ] },
  ],
}

export const TERMS: LegalDoc = {
  title: 'Terms',
  updated: '2026-10-20',
  intro: 'This is a draft. Meowdrobe must review it with a lawyer before public launch.',
  sections: [
    { heading: 'The waitlist', body: [
      'Joining the waitlist reserves a position in the queue for a private beta. It does not guarantee access, a launch date, or any feature shown on this site.',
    ] },
    { heading: 'The quiz', body: [
      'The style placement quiz is a creative segmentation exercise, not a measured or scientific assessment.',
    ] },
    { heading: 'Content', body: [
      'All artwork, mascots and text on this site belong to Meowdrobe. Please do not reuse them without permission.',
    ] },
    { heading: 'Contact', body: ['Questions go to hello@vivie.club.'] },
  ],
}
