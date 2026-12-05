import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { StyleQuiz } from '@/components/sections/StyleQuiz'

const ok = { ok: true, status: 'created', position: 12, batch: 1, archetype: 'maximal', emailSent: true }

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (String(url).endsWith('/count')) return new Response(JSON.stringify({ taken: 3, cap: 5000 }), { status: 200 })
    return new Response(JSON.stringify(ok), { status: 200 })
  }))
})
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals() })

async function answerAll(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /Eclectic Maximalist/ }))
  await user.click(screen.getByRole('button', { name: /nothing to wear/ }))
  await user.click(screen.getByRole('button', { name: /Automate my morning/ }))
}

test('three answers lead to the email form; submit disabled until valid + consent', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<StyleQuiz />)
  expect(screen.getByText('Batch 01 · 5,000 curator places')).toBeDefined()
  await answerAll(user)
  const submit = screen.getByRole('button', { name: /secure my spot/i })
  expect(submit.hasAttribute('disabled')).toBe(true)
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'me@vivie.club')
  expect(submit.hasAttribute('disabled')).toBe(true)
  await user.click(screen.getByRole('checkbox'))
  expect(submit.hasAttribute('disabled')).toBe(false)
})

test('successful submit shows verdict with archetype, position and inbox hint', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<StyleQuiz />)
  await answerAll(user)
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'me@vivie.club')
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /secure my spot/i }))
  expect(screen.getByText('DIGITIZING ARCHIVE…')).toBeDefined()
  await act(async () => { vi.advanceTimersByTime(1000) })
  expect(await screen.findByText('Eclectic Collector')).toBeDefined()
  expect(screen.getByText("You're in Batch 01. Position #12.")).toBeDefined()
  expect(screen.getByText('Check your inbox.')).toBeDefined()
  const call = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.find((c) => String(c[0]).endsWith('/api/waitlist'))!
  expect(JSON.parse((call[1] as RequestInit).body as string)).toEqual({ email: 'me@vivie.club', consent: true, answers: { energy: 'maximal', lie: 'nothing', priority: 'styling' }, source: 'landing' })
})

test('429 shows the rate message and Retry restores the form with the email intact', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (String(url).endsWith('/count')) return new Response(JSON.stringify({ taken: 0, cap: 5000 }), { status: 200 })
    return new Response(JSON.stringify({ ok: false, error: 'rate_limited' }), { status: 429 })
  }))
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<StyleQuiz />)
  await answerAll(user)
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'me@vivie.club')
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /secure my spot/i }))
  await act(async () => { vi.advanceTimersByTime(1000) })
  expect(await screen.findByText('Too many tries, take a breath and retry in a bit.')).toBeDefined()
  expect((screen.getByRole('textbox', { name: 'Email' }) as HTMLInputElement).value).toBe('me@vivie.club')
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(ok), { status: 200 })))
  await user.click(screen.getByRole('button', { name: 'Retry' }))
  await act(async () => { vi.advanceTimersByTime(1000) })
  expect(await screen.findByText('Eclectic Collector')).toBeDefined()
})

async function reachSubmit(user: ReturnType<typeof userEvent.setup>) {
  await answerAll(user)
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'me@vivie.club')
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /secure my spot/i }))
}

test('500 shows the generic error', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (String(url).endsWith('/count')) return new Response(JSON.stringify({ taken: 0, cap: 5000 }), { status: 200 })
    return new Response(JSON.stringify({ ok: false, error: 'server_error' }), { status: 500 })
  }))
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<StyleQuiz />)
  await reachSubmit(user)
  await act(async () => { vi.advanceTimersByTime(1000) })
  expect(await screen.findByText('Something glitched. Your answers are safe.')).toBeDefined()
})

test('a network failure shows the generic error, but not before the minimum loading time', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (String(url).endsWith('/count')) return new Response(JSON.stringify({ taken: 0, cap: 5000 }), { status: 200 })
    throw new TypeError('Failed to fetch')
  }))
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<StyleQuiz />)
  await reachSubmit(user)
  await act(async () => { vi.advanceTimersByTime(800) })
  expect(screen.queryByText('Something glitched. Your answers are safe.')).toBeNull()
  expect(screen.getByText(/READING YOUR ROTATION…|DIGITIZING ARCHIVE…/)).toBeDefined()
  await act(async () => { vi.advanceTimersByTime(200) })
  expect(await screen.findByText('Something glitched. Your answers are safe.')).toBeDefined()
})

test('email hint shows for an invalid email, consent hint once the email is valid', async () => {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<StyleQuiz />)
  await answerAll(user)
  const input = screen.getByRole('textbox', { name: 'Email' })
  expect(screen.queryByText('Enter a valid email address.')).toBeNull()
  await user.type(input, 'a@')
  const hint = screen.getByText('Enter a valid email address.')
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(input.getAttribute('aria-describedby')).toBe(hint.id)
  await user.clear(input)
  await user.type(input, 'me@vivie.club')
  expect(screen.queryByText('Enter a valid email address.')).toBeNull()
  expect(input.getAttribute('aria-invalid')).toBeNull()
  const consentHint = screen.getByText('Tick the box to continue.')
  expect(input.getAttribute('aria-describedby')).toBe(consentHint.id)
  await user.click(screen.getByRole('checkbox'))
  expect(screen.queryByText('Tick the box to continue.')).toBeNull()
})

test('shows the claimed count once above the threshold', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ taken: 128, cap: 5000 }), { status: 200 })))
  render(<StyleQuiz showCountFrom={50} />)
  expect(await screen.findByText('Batch 01 · 128 of 5,000 places claimed')).toBeDefined()
})

test('unmounting during loading aborts the request and does not throw', async () => {
  let signal: AbortSignal | undefined
  vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
    if (String(url).endsWith('/count')) return Promise.resolve(new Response(JSON.stringify({ taken: 3, cap: 5000 }), { status: 200 }))
    signal = init?.signal ?? undefined
    return new Promise((_, reject) => {
      signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))
    })
  }))
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const { unmount } = render(<StyleQuiz />)
  await answerAll(user)
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'me@vivie.club')
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /secure my spot/i }))
  const errors = vi.spyOn(console, 'error')
  unmount()
  await act(async () => { vi.advanceTimersByTime(2000) })
  expect(signal?.aborted).toBe(true)
  expect(errors).not.toHaveBeenCalled()
  errors.mockRestore()
})
