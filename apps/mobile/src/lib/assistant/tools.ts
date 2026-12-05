import type { z } from 'zod'

/**
 * Зарезервированный контракт фазы 2 (structured tool calls для LLM‑помощника).
 * В фазе 1 инструменты только открывают экраны; реализации лежат в features/cat/CatPanelScreen.
 */
export interface AssistantContext {
  navigate: (href: string, params?: Record<string, string>) => void
}

export interface AssistantTool<I = unknown> {
  name: string
  description: string
  schema: z.ZodType<I>
  run: (input: I, ctx: AssistantContext) => Promise<void> | void
}
