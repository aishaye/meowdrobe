import { z } from 'zod'
import { ENERGY, LIE, PRIORITY } from '@/lib/archetype'

export const waitlistRequestSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  consent: z.literal(true),
  answers: z.object({
    energy: z.enum(ENERGY),
    lie: z.enum(LIE),
    priority: z.enum(PRIORITY),
  }),
  source: z.string().trim().max(64).optional(),
})

export type WaitlistRequest = z.infer<typeof waitlistRequestSchema>
export type WaitlistErrorCode = 'invalid_email' | 'consent_required' | 'invalid_answers' | 'rate_limited' | 'server_error'

export function classifyIssue(issues: { path: PropertyKey[] }[]): 'invalid_email' | 'consent_required' | 'invalid_answers' {
  if (issues.some((i) => i.path[0] === 'email')) return 'invalid_email'
  if (issues.some((i) => i.path[0] === 'consent')) return 'consent_required'
  return 'invalid_answers'
}
