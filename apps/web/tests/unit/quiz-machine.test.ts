import { describe, it, expect } from 'vitest'
import { initialQuiz, quizReducer, canSubmit, buildRequest, isValidEmail, type QuizState } from '@/components/sections/quiz-machine'

const answered = (): QuizState => {
  let s = initialQuiz
  s = quizReducer(s, { type: 'answer', step: 0, value: 'techno' })
  s = quizReducer(s, { type: 'answer', step: 1, value: 'later' })
  s = quizReducer(s, { type: 'answer', step: 2, value: 'archive' })
  return s
}

describe('quizReducer', () => {
  it('walks 0 → 1 → 2 → email', () => {
    let s = initialQuiz
    expect(s.stage).toBe(0)
    s = quizReducer(s, { type: 'answer', step: 0, value: 'minimal' }); expect(s.stage).toBe(1)
    s = quizReducer(s, { type: 'answer', step: 1, value: 'nothing' }); expect(s.stage).toBe(2)
    s = quizReducer(s, { type: 'answer', step: 2, value: 'styling' }); expect(s.stage).toBe('email')
    expect(s.answers).toEqual({ energy: 'minimal', lie: 'nothing', priority: 'styling' })
  })
  it('ignores answers for a step that is not current', () => {
    const s = quizReducer(initialQuiz, { type: 'answer', step: 2, value: 'styling' })
    expect(s).toBe(initialQuiz)
  })
  it('canSubmit requires a valid email and consent', () => {
    let s = answered()
    expect(canSubmit(s)).toBe(false)
    s = quizReducer(s, { type: 'email', value: 'a@b.co' }); expect(canSubmit(s)).toBe(false)
    s = quizReducer(s, { type: 'consent', value: true }); expect(canSubmit(s)).toBe(true)
    s = quizReducer(s, { type: 'email', value: 'a@' }); expect(canSubmit(s)).toBe(false)
  })
  it('submit → loading → verdict keeps the result', () => {
    let s = quizReducer(quizReducer(answered(), { type: 'email', value: 'a@b.co' }), { type: 'consent', value: true })
    s = quizReducer(s, { type: 'submit' }); expect(s.stage).toBe('loading')
    const result = { ok: true as const, status: 'created' as const, position: 3, batch: 1 as const, archetype: 'techno' as const, emailSent: false }
    s = quizReducer(s, { type: 'success', result }); expect(s.stage).toBe('verdict'); expect(s.result).toEqual(result)
  })
  it('fail → error keeps answers and email; retry returns to email stage', () => {
    let s = quizReducer(quizReducer(answered(), { type: 'email', value: 'a@b.co' }), { type: 'consent', value: true })
    s = quizReducer(quizReducer(s, { type: 'submit' }), { type: 'fail', error: 'rate' })
    expect(s.stage).toBe('error'); expect(s.error).toBe('rate'); expect(s.email).toBe('a@b.co'); expect(s.answers.energy).toBe('techno')
    s = quizReducer(s, { type: 'retry' }); expect(s.stage).toBe('email'); expect(s.error).toBeNull()
  })
  it('buildRequest produces the API body', () => {
    const s = quizReducer(quizReducer(answered(), { type: 'email', value: ' A@B.co ' }), { type: 'consent', value: true })
    expect(buildRequest(s)).toEqual({ email: 'a@b.co', consent: true, answers: { energy: 'techno', lie: 'later', priority: 'archive' }, source: 'landing' })
    expect(() => buildRequest(initialQuiz)).toThrow()
  })
})

describe('isValidEmail', () => {
  it('trims and lowercases before validating', () => {
    expect(isValidEmail('  Me@Vivie.Club ')).toBe(true)
    expect(isValidEmail('a@')).toBe(false)
    expect(isValidEmail('')).toBe(false)
  })
  it('buildRequest sends the normalized email', () => {
    const s = quizReducer(quizReducer(answered(), { type: 'email', value: '  Me@Vivie.Club ' }), { type: 'consent', value: true })
    expect(buildRequest(s).email).toBe('me@vivie.club')
  })
})
