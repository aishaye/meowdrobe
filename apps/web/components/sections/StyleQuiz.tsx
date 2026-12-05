'use client'
import { useEffect, useReducer, useRef, useState } from 'react'
import { Sticker } from '@/components/ui/Sticker'
import { ARCHETYPES } from '@/lib/archetype'
import { QUIZ_COPY, QUIZ_STEPS } from '@/content/quiz'
import { buildRequest, canSubmit, initialQuiz, isValidEmail, quizReducer } from './quiz-machine'
import type { WaitlistOk } from '@/lib/waitlist/service'
import { useWaitlistCount } from './useWaitlistCount'
import { useReducedMotion } from '@/components/ui/useReducedMotion'

/** Плавающие стикеры квиза: позиции .st-1 … .st-9 повторяют прототип V15, картинки — бренд‑стикеры. */
const FLOATERS: { name: Parameters<typeof Sticker>[0]['name']; cls: string; size: number }[] = [
  { name: 'cat.shades-bag', cls: 'st-1', size: 200 },
  { name: 'cat.star-eyes', cls: 'st-2', size: 150 },
  { name: 'icon.sparkle', cls: 'st-3', size: 70 },
  { name: 'icon.coffee', cls: 'st-4', size: 85 },
  { name: 'icon.heart-bubble', cls: 'st-5', size: 100 },
  { name: 'icon.star', cls: 'st-6', size: 100 },
  { name: 'icon.phone', cls: 'st-7', size: 110 },
  { name: 'cat.laptop-headphones', cls: 'st-8', size: 150 },
  { name: 'cat.beanie', cls: 'st-9', size: 120 },
]

const MIN_LOADING_MS = 900

const minLoading = (started: number) => new Promise((r) => setTimeout(r, Math.max(0, MIN_LOADING_MS - (Date.now() - started))))

function isWaitlistOk(j: unknown): j is WaitlistOk {
  if (!j || typeof j !== 'object') return false
  const o = j as Record<string, unknown>
  return o.ok === true && typeof o.position === 'number' && (o.batch === 1 || o.batch === 2)
    && typeof o.archetype === 'string' && Object.hasOwn(ARCHETYPES, o.archetype) && (o.status === 'created' || o.status === 'existing')
}

/** Лёгкая «физика» стикеров из V15: только на устройствах с мышью и без reduced motion. */
function useFloaterDrift(ref: React.RefObject<HTMLDivElement | null>, enabled: boolean) {
  useEffect(() => {
    if (!enabled || typeof window.matchMedia !== 'function' || !window.matchMedia('(pointer: fine)').matches) return
    const els = Array.from(ref.current?.querySelectorAll<HTMLElement>('.quiz-sticker') ?? [])
    let raf = 0
    const tick = (t: number) => {
      els.forEach((el, idx) => {
        if (el.matches(':hover')) return
        const base = idx * 0.8
        const amp = 2 + (idx % 3)
        el.style.translate = `${Math.sin(t / 1200 + base) * amp}px ${Math.cos(t / 1500 + base) * amp}px`
      })
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [ref, enabled])
}

export function StyleQuiz({ showCountFrom = 50 }: { showCountFrom?: number }) {
  const [state, dispatch] = useReducer(quizReducer, initialQuiz)
  const count = useWaitlistCount()
  const [flashIdx, setFlashIdx] = useState(0)
  const abortRef = useRef<AbortController | null>(null)
  const floatersRef = useRef<HTMLDivElement | null>(null)
  const reduced = useReducedMotion()
  useFloaterDrift(floatersRef, !reduced)

  const focusRef = useRef<HTMLElement | null>(null)
  const prevStage = useRef(state.stage)

  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    if (prevStage.current === state.stage) return
    prevStage.current = state.stage
    focusRef.current?.focus({ preventScroll: true })
  }, [state.stage])

  useEffect(() => {
    if (state.stage !== 'loading') return
    const t = setTimeout(() => setFlashIdx(1), 450)
    return () => clearTimeout(t)
  }, [state.stage])

  async function submit() {
    if (!canSubmit(state)) return
    setFlashIdx(0)
    dispatch({ type: 'submit' })
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const started = Date.now()
    try {
      const res = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(buildRequest(state)), signal: ctrl.signal })
      const json = await res.json().catch(() => null)
      await minLoading(started)
      if (ctrl.signal.aborted) return
      if (res.ok && isWaitlistOk(json)) dispatch({ type: 'success', result: json })
      else dispatch({ type: 'fail', error: res.status === 429 ? 'rate' : 'generic' })
    } catch {
      if (ctrl.signal.aborted) return
      await minLoading(started)
      if (!ctrl.signal.aborted) dispatch({ type: 'fail', error: 'generic' })
    }
  }

  const batchLine = count && count.taken >= showCountFrom ? QUIZ_COPY.batchClaimed(count.taken, count.cap) : QUIZ_COPY.batchDefault
  const progress = state.stage === 0 ? 1 : state.stage === 1 ? 2 : 3
  const archetype = state.result ? ARCHETYPES[state.result.archetype] : null
  const emailInvalid = state.email.trim() !== '' && !isValidEmail(state.email)
  const hintId = emailInvalid ? 'quiz-email-hint' : isValidEmail(state.email) && !state.consent ? 'quiz-consent-hint' : undefined
  const showProgress = typeof state.stage === 'number' || state.stage === 'email' || state.stage === 'error'

  return (
    <section id="stylequiz" className="quiz-section-v15" aria-labelledby="quiz-title">
      <div className="quiz-floaters" aria-hidden="true" ref={floatersRef}>
        {FLOATERS.map((f) => (
          <div key={f.name} className={`quiz-sticker ${f.cls}`}><Sticker name={f.name} size={f.size} /></div>
        ))}
      </div>
      <div className="quiz-intro">
        <div className="tag">{QUIZ_COPY.tag}</div>
        <h2 id="quiz-title" className="display">{QUIZ_COPY.heading}</h2>
        <div className="quiz-batch" aria-live="polite">{batchLine}</div>
      </div>

      <div className="quiz-card-v15">
        {showProgress && (
          <div className="quiz-progress-v15" aria-hidden="true">
            {[1, 2, 3].map((n) => <span key={n} className={n <= progress ? 'active' : undefined} />)}
          </div>
        )}

        {state.stage === 0 && (
          <Step focusRef={focusRef} num={QUIZ_STEPS.energy.number} question={QUIZ_STEPS.energy.question}>
            <div className="energy-grid">
              {QUIZ_STEPS.energy.options.map((o) => (
                <button key={o.value} type="button" className="energy-option" onClick={() => dispatch({ type: 'answer', step: 0, value: o.value })}>
                  <strong>{o.title}</strong>
                  <span>{o.sub}</span>
                </button>
              ))}
            </div>
          </Step>
        )}
        {state.stage === 1 && (
          <Step focusRef={focusRef} num={QUIZ_STEPS.lie.number} question={QUIZ_STEPS.lie.question}>
            <div className="lie-list">
              {QUIZ_STEPS.lie.options.map((o) => (
                <button key={o.value} type="button" className="lie-option" onClick={() => dispatch({ type: 'answer', step: 1, value: o.value })}>
                  <span>{o.title}</span>
                  <small>{o.sub}</small>
                  <span className="stamp" aria-hidden="true"><Sticker name="icon.heart-bubble" size={58} /></span>
                </button>
              ))}
            </div>
          </Step>
        )}
        {state.stage === 2 && (
          <Step focusRef={focusRef} num={QUIZ_STEPS.priority.number} question={QUIZ_STEPS.priority.question}>
            <div className="split-choice">
              {QUIZ_STEPS.priority.options.map((o) => (
                <button key={o.value} type="button" className="split-option" onClick={() => dispatch({ type: 'answer', step: 2, value: o.value })}>
                  <div className="split-kicker">{o.kicker}</div>
                  <strong>{o.title}</strong>
                  <span>{o.sub}</span>
                </button>
              ))}
            </div>
          </Step>
        )}

        {(state.stage === 'email' || state.stage === 'error') && (
          <form className="qstep quiz-email-step" ref={focusRef as React.RefObject<HTMLFormElement>} tabIndex={-1} onSubmit={(e) => { e.preventDefault(); void submit() }} noValidate>
            <div className="q-num">{QUIZ_COPY.emailKicker}</div>
            <h3>{QUIZ_COPY.emailHeading}</h3>
            <div className="quiz-email">
              <label htmlFor="quiz-email">Email</label>
              <input id="quiz-email" type="email" autoComplete="email" inputMode="email" value={state.email} onChange={(e) => dispatch({ type: 'email', value: e.target.value })} aria-invalid={emailInvalid || undefined} aria-describedby={hintId} placeholder="you@somewhere.com" />
            </div>
            {hintId === 'quiz-email-hint' && <p id="quiz-email-hint" className="quiz-hint error">{QUIZ_COPY.emailHint}</p>}
            <label className="quiz-consent">
              <input type="checkbox" checked={state.consent} onChange={(e) => dispatch({ type: 'consent', value: e.target.checked })} />
              <span>{QUIZ_COPY.consent.replace('See Privacy Policy.', '')}<a href="/privacy">See Privacy Policy.</a></span>
            </label>
            {hintId === 'quiz-consent-hint' && <p id="quiz-consent-hint" className="quiz-hint">{QUIZ_COPY.consentHint}</p>}
            {state.stage === 'error' && (
              <p role="alert" className="quiz-alert">{state.error === 'rate' ? QUIZ_COPY.errorRate : QUIZ_COPY.errorGeneric}</p>
            )}
            <div className="provider-buttons">
              {state.stage === 'error' ? (
                <button type="button" className="provider-btn" disabled={!canSubmit(state)} onClick={() => void submit()}>{QUIZ_COPY.retry}</button>
              ) : (
                <button type="submit" className="provider-btn" disabled={!canSubmit(state)}>{QUIZ_COPY.submit}</button>
              )}
            </div>
          </form>
        )}

        {state.stage === 'loading' && (
          <div className="quiz-loading" aria-live="polite">
            <div className="flash-line">{QUIZ_COPY.loading[flashIdx]}</div>
          </div>
        )}

        {state.stage === 'verdict' && state.result && archetype && (
          <div className="quiz-verdict" ref={focusRef as React.RefObject<HTMLDivElement>} tabIndex={-1} aria-live="polite">
            <div className="verdict-kicker">{QUIZ_COPY.verdictKicker}</div>
            <div className="verdict-grid">
              <div>
                <span className="paper-label">{QUIZ_COPY.archetypeLabel}</span>
                <div className="verdict-name">{archetype.name}</div>
              </div>
              <div>
                <p>{archetype.copy}</p>
                <p className="verdict-position">{state.result.status === 'existing' ? QUIZ_COPY.existing(state.result.position) : QUIZ_COPY.position(state.result.batch, state.result.position)}</p>
                {state.result.emailSent && <p className="verdict-access">{QUIZ_COPY.inbox}</p>}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}

function Step({ num, question, children, focusRef }: { num: string; question: string; children: React.ReactNode; focusRef: React.RefObject<HTMLElement | null> }) {
  return (
    <div className="qstep">
      <div className="q-num">{num}</div>
      <h3 ref={focusRef as React.RefObject<HTMLHeadingElement>} tabIndex={-1}>{question}</h3>
      {children}
    </div>
  )
}
