import * as z from 'zod/mini'
import { ENERGY, LIE, PRIORITY, type Energy, type Lie, type Priority } from '@/lib/archetype'
import type { WaitlistRequest } from '@/lib/waitlist/schema'
import type { WaitlistOk } from '@/lib/waitlist/service'

export type QuizStage = 0 | 1 | 2 | 'email' | 'loading' | 'verdict' | 'error'
export interface QuizState {
  stage: QuizStage
  answers: { energy?: Energy; lie?: Lie; priority?: Priority }
  email: string
  consent: boolean
  result: WaitlistOk | null
  error: 'generic' | 'rate' | null
}
export type QuizEvent =
  | { type: 'answer'; step: 0 | 1 | 2; value: string }
  | { type: 'email'; value: string }
  | { type: 'consent'; value: boolean }
  | { type: 'submit' }
  | { type: 'success'; result: WaitlistOk }
  | { type: 'fail'; error: 'generic' | 'rate' }
  | { type: 'retry' }

export const initialQuiz: QuizState = { stage: 0, answers: {}, email: '', consent: false, result: null, error: null }

// zod/mini keeps the classic zod runtime out of the client bundle.
const emailSchema = z.email()
const normalizeEmail = (s: string) => s.trim().toLowerCase()

export function isValidEmail(s: string): boolean {
  return emailSchema.safeParse(normalizeEmail(s)).success
}

export function quizReducer(state: QuizState, ev: QuizEvent): QuizState {
  switch (ev.type) {
    case 'answer': {
      if (state.stage !== ev.step) return state
      if (ev.step === 0 && (ENERGY as readonly string[]).includes(ev.value)) return { ...state, stage: 1, answers: { ...state.answers, energy: ev.value as Energy } }
      if (ev.step === 1 && (LIE as readonly string[]).includes(ev.value)) return { ...state, stage: 2, answers: { ...state.answers, lie: ev.value as Lie } }
      if (ev.step === 2 && (PRIORITY as readonly string[]).includes(ev.value)) return { ...state, stage: 'email', answers: { ...state.answers, priority: ev.value as Priority } }
      return state
    }
    case 'email': return { ...state, email: ev.value }
    case 'consent': return { ...state, consent: ev.value }
    case 'submit': return canSubmit(state) ? { ...state, stage: 'loading', error: null } : state
    case 'success': return { ...state, stage: 'verdict', result: ev.result }
    case 'fail': return { ...state, stage: 'error', error: ev.error }
    case 'retry': return { ...state, stage: 'email', error: null }
  }
}

export function canSubmit(state: QuizState): boolean {
  return (state.stage === 'email' || state.stage === 'error') && state.consent && isValidEmail(state.email)
}

export function buildRequest(state: QuizState): WaitlistRequest {
  const { energy, lie, priority } = state.answers
  if (!energy || !lie || !priority) throw new Error('Quiz answers incomplete')
  if (!isValidEmail(state.email)) throw new Error('Quiz email invalid')
  return { email: normalizeEmail(state.email), consent: true, answers: { energy, lie, priority }, source: 'landing' }
}
