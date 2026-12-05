import { ARCHETYPES } from '@/lib/archetype'
import type { WaitlistRow } from './types'

export type SendFn = (msg: { from: string; to: string; subject: string; text: string; html: string }) => Promise<void>

export function buildWelcomeEmail(row: WaitlistRow, siteUrl: string) {
  const batch = String(row.batch).padStart(2, '0')
  const a = ARCHETYPES[row.archetype]
  const subject = `You're in Meowdrobe Batch ${batch}`
  const lines = [
    `Your archetype: ${a.name}.`,
    a.copy,
    ``,
    `Position #${row.position} in Batch ${batch}.`,
    `Private beta invites will follow in waves. Nothing to do right now.`,
    ``,
    `Privacy: ${siteUrl}/privacy`,
  ]
  const text = lines.join('\n')
  const html = `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#1a1026">${lines
    .map((l) => (l ? `<p style="margin:0 0 8px">${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>` : '<br/>'))
    .join('')}</div>`
  return { subject, text, html }
}

async function resendTransport(apiKey: string): Promise<SendFn> {
  const { Resend } = await import('resend')
  const client = new Resend(apiKey)
  return async (msg) => {
    const { error } = await client.emails.send(msg)
    if (error) throw new Error(`resend: ${error.message}`)
  }
}

const SEND_TIMEOUT_MS = 3_000

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error('resend: timeout')), ms)
  })
  return Promise.race([work, timeout]).finally(() => clearTimeout(timer))
}

export function createWelcomeSender(cfg: { apiKey: string; from: string; siteUrl: string }, send?: SendFn) {
  let transport: Promise<SendFn> | null = send ? Promise.resolve(send) : null
  return async (row: WaitlistRow) => {
    transport ??= resendTransport(cfg.apiKey)
    const fn = await transport
    const m = buildWelcomeEmail(row, cfg.siteUrl)
    await withTimeout(fn({ from: cfg.from, to: row.email, ...m }), SEND_TIMEOUT_MS)
  }
}
