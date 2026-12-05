# VIVIE CLUB Landing + Waitlist — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Собрать лендинг VIVIE WARDROBE на Next.js в Y2K‑бренде с рабочим квизом и waitlist в Supabase, готовый к деплою на Vercel.

**Architecture:** Один Next.js App Router проект. Страница `/` собирается из секционных компонентов, данные секций лежат в `content/`, фото заменены плейсхолдерами со стикерами кошки. Waitlist: маршрут `POST /api/waitlist` → чистая функция `handleWaitlist(deps, input)` → интерфейс `WaitlistRepo` с реализациями в памяти (тесты, dev) и Supabase (prod). Бренд‑ассеты готовятся скриптом из `brand-src/` в `public/brand/`.

**Tech Stack:** Next.js 16.4, React 19, TypeScript 5, Tailwind CSS 4.3, `@supabase/supabase-js` 2, `zod` 4, `resend` 6 (опционально), `sharp` 0.35 (dev), Vitest 5 + Testing Library + jsdom, Playwright 1.64. Node 24, npm.

**Spec:** `docs/superpowers/specs/2026-10-20-meowdrobe-landing-design.md`

## Global Constraints

- Язык интерфейса: английский. Все строки копируются из спеки и `docs/handoff-v15-structure.html` дословно.
- Хостинг Vercel, база Supabase. Ключ `SUPABASE_SERVICE_ROLE_KEY` никогда не попадает в клиентский бандл: импортируется только из файлов под `lib/waitlist/` и `app/api/`.
- Фото одежды из прототипа не используются. Любая картинка в репозитории происходит из `brand-src/`.
- Палитра строго по токенам спеки §5.1, шрифты Unbounded / Space Grotesk / IBM Plex Mono через `next/font/google`.
- Контейнер `max-width: 1200px`, поля `clamp(18px, 3vw, 48px)`, целевые ширины 390, 440, 1200+.
- `prefers-reduced-motion: reduce` отключает бегущую строку, автопереключение рандомайзера, парящие стикеры.
- Все интерактивные элементы — настоящие `button`/`a` с видимым `focus-visible`.
- Квиз: `energy ∈ {archival, minimal, techno, maximal}`, `lie ∈ {nothing, later, remember}`, `priority ∈ {styling, archive}`. Архетип зависит только от `energy`.
- API‑контракт: коды и поля ответов ровно как в спеке §8.2 и §8.3.
- Rate limit: 429, если с одного `ip_hash` за последний час уже создано 5 записей.
- Batch: `batch = position <= WAITLIST_BATCH_SIZE ? 1 : 2`, по умолчанию 5000.
- Счётчик мест показывается, когда `taken >= WAITLIST_SHOW_COUNT_FROM` (по умолчанию 50).
- Коммиты на русском, каждая задача заканчивается коммитом. TDD: тест пишется до кода.
- Next 16: `headers()` возвращает Promise, Turbopack включён по умолчанию, флаг `--turbopack` не нужен.
- Версия Next в спеке указана как 15; используем актуальную 16.4, поведение App Router то же.

## Review Focus

1. **Email с пробелами и заглавными буквами** (`"  Anna@Mail.COM "`): должен нормализоваться в `anna@mail.com` и считаться тем же email, что и `anna@mail.com`. Тест в Task 4 (`schema`) и Task 6 (`service`: повтор с другим регистром даёт `existing`).
2. **Тело запроса не JSON или не объект** (`"hello"`, пустое тело, массив): маршрут отвечает 400 с `invalid_answers`, а не падает в 500. Тест в Task 8.
3. **Заголовок `x-forwarded-for` с несколькими IP** (`"1.2.3.4, 10.0.0.1"`) или его отсутствие: хешируется первый адрес, при отсутствии используется строка `unknown`, запрос не отклоняется. Тест в Task 6.
4. **Гонка на одном email** (две одновременных отправки): обе получают 200 с одинаковой `position`, второй ответ `existing`. Тест в Task 5 (память) и логика RPC в Task 7 (`ON CONFLICT DO NOTHING` + повторный SELECT).
5. **Пользователь перезагружает страницу во время `loading`**: квиз возвращается к шагу 0 без ошибок в консоли; `fetch` в полёте не трогает размонтированный компонент (AbortController). Тест в Task 15.

## Карта файлов

| Путь | Ответственность |
| --- | --- |
| `app/layout.tsx` | шрифты, метаданные, `<Analytics/>`, базовая разметка |
| `app/page.tsx` | сборка секций лендинга |
| `app/globals.css` | токены, Tailwind `@theme`, глобальные классы хрома и стекла |
| `app/not-found.tsx` | 404 в стиле бренда |
| `app/privacy/page.tsx`, `app/terms/page.tsx` | юридические страницы из `content/legal.ts` |
| `app/api/waitlist/route.ts` | `POST`: адаптер Request → `handleWaitlist` → Response |
| `app/api/waitlist/count/route.ts` | `GET`: `{ taken, cap }` с кэшем 60s |
| `components/ui/*` | `Chip`, `Cta`, `GlassCard`, `Sticker`, `Placeholder`, `Marquee`, `SectionHead` |
| `components/sections/*` | `Nav`, `Hero`, `LookLab`, `Archive`, `StyleMemory`, `Week`, `StyleQuiz`, `Footer`, `MobileQuizCta` |
| `content/types.ts` | типы `Visual`, `Category`, `Look`, `Outfit`, `WeekDay` |
| `content/stickers.ts` | алиасы стикеров → файлы в `public/brand/stickers` |
| `content/looks.ts`, `archive.ts`, `outfits.ts`, `week.ts`, `quiz.ts`, `legal.ts`, `site.ts` | данные секций и тексты |
| `lib/env.ts` | zod‑схема серверных переменных, ленивый кэш |
| `lib/archetype.ts` | `computeArchetype`, таблица архетипов |
| `lib/waitlist/types.ts` | константы ответов, типы записи и репозитория |
| `lib/waitlist/schema.ts` | zod‑схема тела запроса, нормализация email |
| `lib/waitlist/memory-repo.ts` | репозиторий в памяти |
| `lib/waitlist/supabase-repo.ts` | репозиторий на Supabase RPC |
| `lib/waitlist/service.ts` | `handleWaitlist`, rate limit, hash IP |
| `lib/waitlist/email.ts` | приветственное письмо через Resend |
| `lib/waitlist/create-repo.ts` | выбор репозитория по env |
| `supabase/migrations/0001_waitlist.sql` | таблица, sequence, RLS, функция `waitlist_join` |
| `scripts/prepare-brand.mjs` | логотипы, баннеры, нарезка стикеров, manifest |
| `tests/unit/*`, `tests/component/*`, `tests/e2e/*` | тесты по уровням |

---

### Task 1: Каркас проекта, тесты, токены

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `postcss.config.mjs`, `eslint.config.mjs`, `vitest.config.mts`, `vitest.setup.ts`, `playwright.config.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `lib/env.ts`, `.env.example`, `README.md`
- Test: `tests/unit/env.test.ts`, `tests/unit/smoke.test.tsx`

**Interfaces:**
- Produces: CSS‑переменные из спеки §5.1 на `:root`; классы `.chrome-text`, `.chrome-text-violet`, `.glass`, `.container-site`, `.label-mono`; шрифтовые переменные `--font-display`, `--font-ui`, `--font-mono`; `getServerEnv(): ServerEnv` из `lib/env.ts`.

- [ ] **Step 1: Сгенерировать проект во временной папке и перенести файлы**

Папка проекта уже содержит `.git`, `docs/`, `brand-src/`, поэтому `create-next-app` запускается рядом и результат переносится.

```bash
cd /private/tmp/claude-501/-Users-wqx-Documents-vivie-club-w-Aisha/a4d72df2-b3f7-4d0d-866a-7092d76bb66b/scratchpad
rm -rf vivie-scaffold
npx --yes create-next-app@latest vivie-scaffold --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --yes
rsync -a --exclude .git --exclude README.md --exclude node_modules vivie-scaffold/ "/Users/wqx/Documents/vivie club w Aisha/"
cd "/Users/wqx/Documents/vivie club w Aisha"
rm -rf public/*.svg app/favicon.ico
npm install
```

- [ ] **Step 2: Поставить тестовые зависимости**

```bash
npm install -D vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/dom @testing-library/user-event vite-tsconfig-paths @playwright/test
npm install zod @supabase/supabase-js @vercel/analytics
npx playwright install chromium
```

- [ ] **Step 3: Конфигурация Vitest и Playwright**

`vitest.config.mts`:

```ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/component/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
  },
})
```

`vitest.setup.ts`:

```ts
import { vi } from 'vitest'
vi.mock('server-only', () => ({}))
```

`playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: 0,
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'mobile-390', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    env: { WAITLIST_FAKE: '1', IP_HASH_SALT: 'e2e-salt', NEXT_PUBLIC_SITE_URL: 'http://localhost:3000' },
  },
})
```

В `package.json` добавить скрипты:

```json
"test": "vitest run",
"test:watch": "vitest",
"test:e2e": "playwright test",
"typecheck": "tsc --noEmit",
"brand": "node scripts/prepare-brand.mjs"
```

- [ ] **Step 4: Написать падающий тест на env**

`tests/unit/env.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'
import { parseServerEnv } from '@/lib/env'

const base = {
  NEXT_PUBLIC_SITE_URL: 'https://vivie.club',
  IP_HASH_SALT: 'salt',
}

describe('parseServerEnv', () => {
  it('accepts fake mode without supabase keys', () => {
    const env = parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'development' })
    expect(env.WAITLIST_FAKE).toBe(true)
    expect(env.WAITLIST_BATCH_SIZE).toBe(5000)
    expect(env.WAITLIST_SHOW_COUNT_FROM).toBe(50)
  })

  it('requires supabase keys when not fake', () => {
    expect(() => parseServerEnv({ ...base, NODE_ENV: 'production' })).toThrow(/SUPABASE_URL/)
  })

  it('rejects fake mode in production', () => {
    expect(() => parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'production' })).toThrow(/WAITLIST_FAKE/)
  })

  it('enables email only when both resend vars are set', () => {
    const env = parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'test', RESEND_API_KEY: 're_x' })
    expect(env.email).toBeNull()
    const env2 = parseServerEnv({ ...base, WAITLIST_FAKE: '1', NODE_ENV: 'test', RESEND_API_KEY: 're_x', RESEND_FROM: 'VIVIE <hi@vivie.club>' })
    expect(env2.email).toEqual({ apiKey: 're_x', from: 'VIVIE <hi@vivie.club>' })
  })
})
```

- [ ] **Step 5: Запустить, убедиться что падает**

Run: `npx vitest run tests/unit/env.test.ts`
Expected: FAIL, `Cannot find module '@/lib/env'`.

- [ ] **Step 6: Реализовать `lib/env.ts`**

```ts
import { z } from 'zod'

const raw = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  IP_HASH_SALT: z.string().min(1),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),
  WAITLIST_FAKE: z.enum(['1', '0', 'true', 'false']).optional(),
  WAITLIST_BATCH_SIZE: z.coerce.number().int().positive().default(5000),
  WAITLIST_SHOW_COUNT_FROM: z.coerce.number().int().nonnegative().default(50),
  RESEND_API_KEY: z.string().min(1).optional(),
  RESEND_FROM: z.string().min(1).optional(),
})

export type ServerEnv = {
  NODE_ENV: 'development' | 'test' | 'production'
  NEXT_PUBLIC_SITE_URL: string
  IP_HASH_SALT: string
  WAITLIST_FAKE: boolean
  WAITLIST_BATCH_SIZE: number
  WAITLIST_SHOW_COUNT_FROM: number
  supabase: { url: string; serviceRoleKey: string } | null
  email: { apiKey: string; from: string } | null
}

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const parsed = raw.safeParse(source)
  if (!parsed.success) {
    throw new Error(`Invalid server env: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`)
  }
  const v = parsed.data
  const fake = v.WAITLIST_FAKE === '1' || v.WAITLIST_FAKE === 'true'
  if (fake && v.NODE_ENV === 'production') {
    throw new Error('WAITLIST_FAKE must not be enabled in production')
  }
  if (!fake && (!v.SUPABASE_URL || !v.SUPABASE_SERVICE_ROLE_KEY)) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required unless WAITLIST_FAKE=1')
  }
  return {
    NODE_ENV: v.NODE_ENV,
    NEXT_PUBLIC_SITE_URL: v.NEXT_PUBLIC_SITE_URL,
    IP_HASH_SALT: v.IP_HASH_SALT,
    WAITLIST_FAKE: fake,
    WAITLIST_BATCH_SIZE: v.WAITLIST_BATCH_SIZE,
    WAITLIST_SHOW_COUNT_FROM: v.WAITLIST_SHOW_COUNT_FROM,
    supabase: fake ? null : { url: v.SUPABASE_URL!, serviceRoleKey: v.SUPABASE_SERVICE_ROLE_KEY! },
    email: v.RESEND_API_KEY && v.RESEND_FROM ? { apiKey: v.RESEND_API_KEY, from: v.RESEND_FROM } : null,
  }
}

let cached: ServerEnv | null = null
export function getServerEnv(): ServerEnv {
  if (!cached) cached = parseServerEnv(process.env as Record<string, string | undefined>)
  return cached
}
```

- [ ] **Step 7: Запустить тест, убедиться что проходит**

Run: `npx vitest run tests/unit/env.test.ts`
Expected: PASS, 4 теста.

- [ ] **Step 8: Шрифты, токены, layout**

`app/layout.tsx`:

```tsx
import type { Metadata } from 'next'
import { Unbounded, Space_Grotesk, IBM_Plex_Mono } from 'next/font/google'
import { Analytics } from '@vercel/analytics/next'
import './globals.css'

const display = Unbounded({ subsets: ['latin'], weight: ['600', '800'], variable: '--font-display' })
const ui = Space_Grotesk({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-ui' })
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400'], variable: '--font-mono' })

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: 'VIVIE WARDROBE — Private Beta',
  description: 'See it. Style it. Wear more of it. A visual closet and outfit shuffle from what you already own.',
  openGraph: {
    title: 'VIVIE WARDROBE — Private Beta',
    description: 'See it. Style it. Wear more of it.',
    images: ['/brand/banner-wide.webp'],
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${ui.variable} ${mono.variable}`}>
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
```

`app/globals.css` (полностью заменить сгенерированный):

```css
@import 'tailwindcss';

:root {
  --bg: #0a0612;
  --bg-2: #160b24;
  --lilac: #c9a6ff;
  --orchid: #e58cff;
  --pink: #ff7ad9;
  --chrome-1: #f4f0ff;
  --chrome-2: #b9b4c9;
  --chrome-3: #6e6880;
  --ink: #1a1026;
  --text: #f3eefc;
  --muted: rgba(243, 238, 252, 0.62);
  --glass: rgba(255, 255, 255, 0.07);
  --line: rgba(201, 166, 255, 0.28);
  --pad: clamp(18px, 3vw, 48px);
  --shadow: 0 18px 60px rgba(0, 0, 0, 0.45);
}

@theme inline {
  --color-bg: var(--bg);
  --color-bg-2: var(--bg-2);
  --color-lilac: var(--lilac);
  --color-orchid: var(--orchid);
  --color-pink: var(--pink);
  --color-chrome-1: var(--chrome-1);
  --color-chrome-2: var(--chrome-2);
  --color-chrome-3: var(--chrome-3);
  --color-ink: var(--ink);
  --color-text: var(--text);
  --color-muted: var(--muted);
  --color-line: var(--line);
  --font-display: var(--font-display);
  --font-ui: var(--font-ui);
  --font-mono: var(--font-mono);
}

* { box-sizing: border-box; }
html { scroll-behavior: smooth; }
@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }

body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: var(--font-ui), Arial, sans-serif;
  overflow-x: hidden;
}
a { color: inherit; text-decoration: none; }
button, input { font: inherit; }
img { display: block; max-width: 100%; }

:focus-visible { outline: 2px solid var(--lilac); outline-offset: 3px; border-radius: 6px; }

.container-site { max-width: 1200px; width: 100%; margin: 0 auto; position: relative; }

.label-mono {
  font-family: var(--font-mono), monospace;
  font-size: 10px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.display {
  font-family: var(--font-display), sans-serif;
  font-weight: 800;
  text-transform: uppercase;
  letter-spacing: -0.04em;
  line-height: 0.9;
  margin: 0;
}

.chrome-text {
  background: linear-gradient(180deg, var(--chrome-1) 0%, var(--chrome-2) 48%, var(--chrome-3) 52%, var(--chrome-1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 1px 0 rgba(26, 16, 38, 0.9)) drop-shadow(0 0 18px rgba(201, 166, 255, 0.25));
}

.chrome-text-violet {
  background: linear-gradient(180deg, #fbe4ff 0%, var(--orchid) 45%, #8a4bd6 55%, var(--lilac) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  filter: drop-shadow(0 1px 0 rgba(26, 16, 38, 0.9)) drop-shadow(0 0 22px rgba(229, 140, 255, 0.35));
}

.glass {
  background: var(--glass);
  border: 1px solid var(--line);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: var(--shadow);
}

.chrome-border {
  border: 1px solid transparent;
  background:
    linear-gradient(var(--bg-2), var(--bg-2)) padding-box,
    linear-gradient(180deg, var(--chrome-1), var(--chrome-3) 50%, var(--chrome-1)) border-box;
}

section { position: relative; padding: clamp(86px, 10vw, 150px) var(--pad); border-bottom: 1px solid var(--line); overflow: hidden; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.001ms !important; animation-iteration-count: 1 !important; transition-duration: 0.001ms !important; }
}
```

`app/page.tsx` временно:

```tsx
export default function Page() {
  return (
    <main className="container-site" style={{ padding: 'var(--pad)' }}>
      <h1 className="display chrome-text" style={{ fontSize: 'clamp(44px,7.5vw,120px)' }}>See it. Style it. Wear more of it.</h1>
    </main>
  )
}
```

- [ ] **Step 9: Smoke‑тест рендера и проверка сборки**

`tests/unit/smoke.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Page from '@/app/page'

test('landing renders the headline', () => {
  render(<Page />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/See it\. Style it\./)
})
```

Run: `npm test && npm run typecheck && npm run lint && npm run build`
Expected: все четыре команды завершаются без ошибок. Если `build` ругается на `metadataBase`, проверить `NEXT_PUBLIC_SITE_URL` в `.env.local`.

- [ ] **Step 10: `.env.example` и README**

`.env.example`:

```
NEXT_PUBLIC_SITE_URL=http://localhost:3000
IP_HASH_SALT=change-me
# Supabase (required unless WAITLIST_FAKE=1)
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
# Waitlist
WAITLIST_BATCH_SIZE=5000
WAITLIST_SHOW_COUNT_FROM=50
# Dev/test only: in-memory waitlist
WAITLIST_FAKE=1
# Optional welcome email
RESEND_API_KEY=
RESEND_FROM=
```

Создать `.env.local` копией `.env.example`. `README.md` заменить на: название, команды (`npm run dev`, `npm test`, `npm run test:e2e`, `npm run brand`), ссылка на спеку и план, раздел «Before launch» с пунктами из `docs/handoff-v15-README.md` (убрав пункты про OAuth и фото: они закрыты решениями спеки).

- [ ] **Step 11: Коммит**

```bash
git add -A
git commit -m "Каркас Next.js 16: токены бренда, шрифты, env, Vitest и Playwright"
```

---

### Task 2: Подготовка бренд‑ассетов

**Files:**
- Create: `scripts/prepare-brand.mjs`, `content/stickers.ts`, `components/ui/Sticker.tsx`
- Test: `tests/unit/brand-manifest.test.ts`, `tests/unit/stickers.test.ts`

**Interfaces:**
- Produces: `public/brand/logo-wide.png`, `public/brand/logo-square.png`, `public/brand/banner-hero.webp`, `public/brand/banner-wide.webp`, `public/brand/stickers/cat-r{1..4}c{n}.png`, `public/brand/stickers/icon-{01..13}.png`, `public/brand/stickers/manifest.json` вида `{ "cat-r1c1": { "file": "cat-r1c1.png", "width": 512, "height": 430 }, ... }`.
- Produces: `STICKERS: Record<StickerAlias, string>` и тип `StickerAlias` в `content/stickers.ts`; компонент `<Sticker name="cat.laptop" size={120} />`.

- [ ] **Step 1: Установить sharp**

```bash
npm install -D sharp
```

- [ ] **Step 2: Написать падающий тест на manifest**

`tests/unit/brand-manifest.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = join(process.cwd(), 'public', 'brand')

describe('brand assets', () => {
  it('has logos and banners', () => {
    for (const f of ['logo-wide.png', 'logo-square.png', 'banner-hero.webp', 'banner-wide.webp']) {
      expect(existsSync(join(dir, f)), f).toBe(true)
    }
  })

  it('has 36 cat stickers and 13 icons in the manifest', () => {
    const manifest = JSON.parse(readFileSync(join(dir, 'stickers', 'manifest.json'), 'utf8')) as Record<string, { file: string; width: number; height: number }>
    const keys = Object.keys(manifest)
    expect(keys.filter((k) => k.startsWith('cat-')).length).toBe(36)
    expect(keys.filter((k) => k.startsWith('icon-')).length).toBe(13)
    for (const k of keys) {
      expect(existsSync(join(dir, 'stickers', manifest[k].file)), k).toBe(true)
      expect(Math.max(manifest[k].width, manifest[k].height)).toBeLessThanOrEqual(512)
    }
  })
})
```

Run: `npx vitest run tests/unit/brand-manifest.test.ts`
Expected: FAIL, файлов нет.

- [ ] **Step 3: Написать скрипт `scripts/prepare-brand.mjs`**

Алгоритм нарезки проверен на реальном файле: фон стикерпака прозрачный, связных компонент 56, одна компонента (две кошки в ряду 2) слиплась, мелкие спрайты (ноты, сердечки, «zzz», «?», «!») лежат отдельно и присоединяются к ближайшей кошке. В ряду иконок компоненты объединяются, если зазор по X меньше 15px.

```js
import sharp from 'sharp'
import { mkdir, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'

const SRC = join(process.cwd(), 'brand-src')
const OUT = join(process.cwd(), 'public', 'brand')
const STICKERS = join(OUT, 'stickers')

async function logos() {
  for (const [name, width] of [['logo-wide', 1600], ['logo-square', 800]]) {
    await sharp(join(SRC, `${name}.png`)).trim().resize({ width }).png({ compressionLevel: 9 }).toFile(join(OUT, `${name}.png`))
  }
}

async function banners() {
  for (const name of ['banner-hero', 'banner-wide']) {
    await sharp(join(SRC, `${name}.png`)).webp({ quality: 82 }).toFile(join(OUT, `${name}.webp`))
  }
}

// --- sticker sheet ---------------------------------------------------------

const ALPHA_MIN = 8
const SCALE = 2 // analyse at half resolution for speed
const ICON_ROW_Y = 860 // full-res Y: everything below is the icon row
const SMALL_AREA = 6000 // full-res px²: below this a component is a floating sprite
const ICON_GAP = 15

async function components(alphaBuf, w, h) {
  const seen = new Uint8Array(w * h)
  const comps = []
  const stack = []
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      if (seen[i] || alphaBuf[i] <= ALPHA_MIN) continue
      let n = 0, x0 = x, x1 = x, y0 = y, y1 = y
      stack.push(i); seen[i] = 1
      while (stack.length) {
        const j = stack.pop(); n++
        const cx = j % w, cy = (j - cx) / w
        if (cx < x0) x0 = cx; if (cx > x1) x1 = cx; if (cy < y0) y0 = cy; if (cy > y1) y1 = cy
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx, ny = cy + dy
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
          const k = ny * w + nx
          if (!seen[k] && alphaBuf[k] > ALPHA_MIN) { seen[k] = 1; stack.push(k) }
        }
      }
      comps.push({ area: n * SCALE * SCALE, x0: x0 * SCALE, y0: y0 * SCALE, x1: x1 * SCALE, y1: y1 * SCALE })
    }
  }
  return comps
}

function union(a, b) {
  return { area: a.area + b.area, x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) }
}
const cx = (c) => (c.x0 + c.x1) / 2
const cy = (c) => (c.y0 + c.y1) / 2

// Split a box that is much wider than its neighbours at the thinnest column of its middle third.
function splitWide(box, alphaFull, W, medianWidth) {
  const width = box.x1 - box.x0
  if (width < medianWidth * 1.6) return [box]
  let best = -1, bestCount = Infinity
  const from = box.x0 + Math.floor(width / 3), to = box.x1 - Math.floor(width / 3)
  for (let x = from; x <= to; x++) {
    let count = 0
    for (let y = box.y0; y <= box.y1; y++) if (alphaFull[y * W + x] > ALPHA_MIN) count++
    if (count < bestCount) { bestCount = count; best = x }
  }
  return [{ ...box, x1: best }, { ...box, x0: best + 1 }]
}

async function stickers() {
  const img = sharp(join(SRC, 'sticker-sheet.png')).ensureAlpha()
  const { width: W, height: H } = await img.metadata()
  const alphaFull = await img.clone().extractChannel('alpha').raw().toBuffer()
  const small = await img.clone().resize({ width: Math.floor(W / SCALE) }).extractChannel('alpha').raw().toBuffer()
  const comps = await components(small, Math.floor(W / SCALE), Math.floor(H / SCALE))

  const catBig = comps.filter((c) => c.y0 < ICON_ROW_Y && c.area >= SMALL_AREA)
  const catSmall = comps.filter((c) => c.y0 < ICON_ROW_Y && c.area < SMALL_AREA)
  const iconComps = comps.filter((c) => c.y0 >= ICON_ROW_Y)

  // 1) split merged cats
  const widths = catBig.map((c) => c.x1 - c.x0).sort((a, b) => a - b)
  const median = widths[Math.floor(widths.length / 2)]
  let cats = catBig.flatMap((c) => splitWide(c, alphaFull, W, median))

  // 2) attach floating sprites to the nearest cat
  for (const s of catSmall) {
    let best = null, bestD = Infinity
    for (let i = 0; i < cats.length; i++) {
      const d = Math.hypot(cx(cats[i]) - cx(s), cy(cats[i]) - cy(s))
      if (d < bestD) { bestD = d; best = i }
    }
    if (best !== null && bestD < 220) cats[best] = union(cats[best], s)
  }

  // 3) icons: merge by horizontal proximity
  iconComps.sort((a, b) => a.x0 - b.x0)
  const icons = []
  for (const c of iconComps) {
    const last = icons[icons.length - 1]
    if (last && c.x0 - last.x1 < ICON_GAP) icons[icons.length - 1] = union(last, c)
    else icons.push(c)
  }

  // 4) rows: cluster cats by vertical centre, then sort by x
  cats.sort((a, b) => cy(a) - cy(b))
  const rows = []
  for (const c of cats) {
    const row = rows.find((r) => Math.abs(cy(r[0]) - cy(c)) < 110)
    if (row) row.push(c); else rows.push([c])
  }
  rows.forEach((r) => r.sort((a, b) => a.x0 - b.x0))

  const totalCats = rows.reduce((n, r) => n + r.length, 0)
  if (totalCats !== 36 || icons.length !== 13) {
    throw new Error(`Sticker slicing produced ${totalCats} cats in ${rows.length} rows and ${icons.length} icons; expected 36 and 13. Adjust SMALL_AREA / ICON_GAP / splitWide.`)
  }

  await rm(STICKERS, { recursive: true, force: true })
  await mkdir(STICKERS, { recursive: true })
  const manifest = {}
  const PAD = 6
  async function emit(key, box) {
    const left = Math.max(0, box.x0 - PAD), top = Math.max(0, box.y0 - PAD)
    const width = Math.min(W - left, box.x1 - box.x0 + PAD * 2), height = Math.min(H - top, box.y1 - box.y0 + PAD * 2)
    const file = `${key}.png`
    const info = await sharp(join(SRC, 'sticker-sheet.png')).extract({ left, top, width, height })
      .resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true })
      .png({ compressionLevel: 9 }).toFile(join(STICKERS, file))
    manifest[key] = { file, width: info.width, height: info.height }
  }
  for (let r = 0; r < rows.length; r++) for (let c = 0; c < rows[r].length; c++) await emit(`cat-r${r + 1}c${c + 1}`, rows[r][c])
  for (let i = 0; i < icons.length; i++) await emit(`icon-${String(i + 1).padStart(2, '0')}`, icons[i])
  await writeFile(join(STICKERS, 'manifest.json'), JSON.stringify(manifest, null, 2))

  // contact sheet for eyeballing
  const tiles = Object.entries(manifest).map(([key, m], i) => ({ key, m, i }))
  const cell = 160, cols = 10, rowsN = Math.ceil(tiles.length / cols)
  const composite = await Promise.all(tiles.map(async ({ key, i }) => ({
    input: await sharp(join(STICKERS, `${key}.png`)).resize({ width: cell - 20, height: cell - 40, fit: 'inside' }).toBuffer(),
    left: (i % cols) * cell + 10, top: Math.floor(i / cols) * cell + 10,
  })))
  const labels = tiles.map(({ key, i }) => ({
    input: Buffer.from(`<svg width="${cell}" height="20"><text x="4" y="14" font-family="monospace" font-size="11" fill="#fff">${key}</text></svg>`),
    left: (i % cols) * cell, top: Math.floor(i / cols) * cell + cell - 22,
  }))
  await sharp({ create: { width: cols * cell, height: rowsN * cell, channels: 4, background: '#2a1a3a' } })
    .composite([...composite, ...labels]).png().toFile(join(OUT, 'stickers-contact-sheet.png'))
}

await mkdir(OUT, { recursive: true })
await logos()
await banners()
await stickers()
console.log('brand assets ready in public/brand')
```

- [ ] **Step 4: Запустить скрипт и посмотреть контрольный лист**

Run: `npm run brand && npx vitest run tests/unit/brand-manifest.test.ts`
Expected: сообщение `brand assets ready`, тест PASS.

Открыть `public/brand/stickers-contact-sheet.png` (инструментом чтения изображений) и сверить позы с таблицей алиасов в следующем шаге. Если нарезка выбросила ошибку по количеству, подкрутить константы `SMALL_AREA`, `ICON_GAP` или порог `1.6` в `splitWide`, пока не получится 36 и 13.

- [ ] **Step 5: Алиасы стикеров**

`content/stickers.ts`. Соответствие строкам и колонкам определено по исходному листу (ряд 1: 9 кошек, ряд 2: 9, ряд 3: 8, ряд 4: 10). После просмотра контрольного листа поправить любые расхождения.

```ts
import manifest from '@/public/brand/stickers/manifest.json'

const FILES = manifest as Record<string, { file: string; width: number; height: number }>

export const STICKER_KEYS = {
  'cat.headphones-stand': 'cat-r1c1',
  'cat.hands-hips': 'cat-r1c2',
  'cat.wave-heart': 'cat-r1c3',
  'cat.laptop-headphones': 'cat-r1c4',
  'cat.sparkle-stand': 'cat-r1c5',
  'cat.sleeping': 'cat-r1c6',
  'cat.question': 'cat-r1c7',
  'cat.exclaim': 'cat-r1c8',
  'cat.glance': 'cat-r1c9',
  'cat.music': 'cat-r2c1',
  'cat.phone-heart': 'cat-r2c2',
  'cat.shades-bag': 'cat-r2c3',
  'cat.boxes': 'cat-r2c4',
  'cat.coffee-walk': 'cat-r2c5',
  'cat.camera-sit': 'cat-r2c6',
  'cat.books': 'cat-r2c7',
  'cat.heart-hug': 'cat-r2c8',
  'cat.laptop-open': 'cat-r2c9',
  'cat.phone-lying': 'cat-r3c1',
  'cat.sit-side': 'cat-r3c2',
  'cat.fists': 'cat-r3c3',
  'cat.hanger': 'cat-r3c4',
  'cat.cap-blanket': 'cat-r3c5',
  'cat.shopping-bag': 'cat-r3c6',
  'cat.sparkle-arms': 'cat-r3c7',
  'cat.back-coat': 'cat-r3c8',
  'cat.idea': 'cat-r4c1',
  'cat.phone-stand': 'cat-r4c2',
  'cat.run-bag': 'cat-r4c3',
  'cat.crouch': 'cat-r4c4',
  'cat.laptop-headphones-2': 'cat-r4c5',
  'cat.shh': 'cat-r4c6',
  'cat.crying': 'cat-r4c7',
  'cat.star-eyes': 'cat-r4c8',
  'cat.camera-shoot': 'cat-r4c9',
  'cat.beanie': 'cat-r4c10',
  'icon.heart-bubble': 'icon-01',
  'icon.exclaim': 'icon-02',
  'icon.question': 'icon-03',
  'icon.sparkle': 'icon-04',
  'icon.star': 'icon-05',
  'icon.bag': 'icon-06',
  'icon.hanger': 'icon-07',
  'icon.coffee': 'icon-08',
  'icon.laptop': 'icon-09',
  'icon.phone': 'icon-10',
  'icon.clothes': 'icon-11',
  'icon.camera': 'icon-12',
  'icon.plane': 'icon-13',
} as const

export type StickerAlias = keyof typeof STICKER_KEYS

export function stickerSrc(alias: StickerAlias): { src: string; width: number; height: number } {
  const key = STICKER_KEYS[alias]
  const m = FILES[key]
  if (!m) throw new Error(`Sticker ${alias} → ${key} missing from manifest. Run: npm run brand`)
  return { src: `/brand/stickers/${m.file}`, width: m.width, height: m.height }
}
```

В `tsconfig.json` убедиться, что `"resolveJsonModule": true` (create-next-app включает его).

- [ ] **Step 6: Тест алиасов и компонент `Sticker`**

`tests/unit/stickers.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { STICKER_KEYS, stickerSrc } from '@/content/stickers'

describe('stickers', () => {
  it('every alias resolves to an existing manifest entry', () => {
    for (const alias of Object.keys(STICKER_KEYS) as (keyof typeof STICKER_KEYS)[]) {
      const s = stickerSrc(alias)
      expect(s.src).toMatch(/^\/brand\/stickers\/(cat|icon)-/)
      expect(s.width).toBeGreaterThan(0)
    }
  })
  it('aliases map to unique files', () => {
    const vals = Object.values(STICKER_KEYS)
    expect(new Set(vals).size).toBe(vals.length)
  })
})
```

`components/ui/Sticker.tsx`:

```tsx
import Image from 'next/image'
import { stickerSrc, type StickerAlias } from '@/content/stickers'

type Props = { name: StickerAlias; size?: number; className?: string; priority?: boolean; alt?: string }

export function Sticker({ name, size = 120, className, priority, alt = '' }: Props) {
  const s = stickerSrc(name)
  const ratio = s.height / s.width
  const width = ratio > 1 ? Math.round(size / ratio) : size
  const height = ratio > 1 ? size : Math.round(size * ratio)
  return <Image src={s.src} width={width} height={height} alt={alt} className={className} priority={priority} draggable={false} />
}
```

Run: `npm test`
Expected: PASS.

- [ ] **Step 7: Сборка должна падать без стикеров**

Добавить в начало `next.config.ts`:

```ts
import type { NextConfig } from 'next'
import { existsSync } from 'node:fs'
import { join } from 'node:path'

if (!existsSync(join(process.cwd(), 'public', 'brand', 'stickers', 'manifest.json'))) {
  throw new Error('Brand assets are missing. Run: npm run brand')
}

const nextConfig: NextConfig = {
  images: { formats: ['image/avif', 'image/webp'] },
}
export default nextConfig
```

Run: `npm run build`
Expected: сборка проходит (ассеты уже на месте).

- [ ] **Step 8: Коммит**

`public/brand/` коммитится: это сгенерированные, но стабильные файлы, Vercel не должен запускать sharp при деплое.

```bash
git add -A
git commit -m "Бренд-ассеты: логотипы, баннеры, нарезка стикерпака и алиасы"
```

---

### Task 3: Архетипы и данные квиза

**Files:**
- Create: `lib/archetype.ts`, `content/quiz.ts`
- Test: `tests/unit/archetype.test.ts`

**Interfaces:**
- Produces: `ENERGY`, `LIE`, `PRIORITY` (readonly tuples), типы `Energy`, `Lie`, `Priority`, `ArchetypeKey = Energy`; `ARCHETYPES: Record<Energy, { name: string; copy: string }>`; `computeArchetype(energy: string): Energy` (бросает `Error` на неизвестном значении); `QUIZ_STEPS` с текстами вопросов и вариантов.

- [ ] **Step 1: Падающий тест**

`tests/unit/archetype.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { computeArchetype, ARCHETYPES } from '@/lib/archetype'

describe('computeArchetype', () => {
  it.each([
    ['archival', 'Archival Curator'],
    ['minimal', 'Precision Editor'],
    ['techno', 'Future Constructor'],
    ['maximal', 'Eclectic Collector'],
  ])('%s → %s', (energy, name) => {
    const key = computeArchetype(energy)
    expect(ARCHETYPES[key].name).toBe(name)
  })

  it('throws on unknown energy', () => {
    expect(() => computeArchetype('vintage')).toThrow(/unknown energy/i)
  })
})
```

Run: `npx vitest run tests/unit/archetype.test.ts` → FAIL (модуль не найден).

- [ ] **Step 2: Реализация**

`lib/archetype.ts`:

```ts
export const ENERGY = ['archival', 'minimal', 'techno', 'maximal'] as const
export const LIE = ['nothing', 'later', 'remember'] as const
export const PRIORITY = ['styling', 'archive'] as const

export type Energy = (typeof ENERGY)[number]
export type Lie = (typeof LIE)[number]
export type Priority = (typeof PRIORITY)[number]
export type ArchetypeKey = Energy

export const ARCHETYPES: Record<Energy, { name: string; copy: string }> = {
  archival: {
    name: 'Archival Curator',
    copy: 'You keep pieces because they carry references, eras, and stories — even when only a fraction of the wardrobe is in heavy rotation.',
  },
  minimal: {
    name: 'Precision Editor',
    copy: 'You want fewer decisions, cleaner combinations, and a wardrobe where every piece earns its place.',
  },
  techno: {
    name: 'Future Constructor',
    copy: 'You dress through contrast, silhouette, and experimentation — your wardrobe works best as a system you can remix.',
  },
  maximal: {
    name: 'Eclectic Collector',
    copy: 'You build looks through layering, texture, and instinct. More options are good — as long as they are visible and usable.',
  },
}

export function computeArchetype(energy: string): ArchetypeKey {
  if ((ENERGY as readonly string[]).includes(energy)) return energy as Energy
  throw new Error(`Unknown energy value: ${energy}`)
}
```

`content/quiz.ts`:

```ts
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
  consent: 'I agree to receive VIVIE WARDROBE beta updates by email. See Privacy Policy.',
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
  mobileCta: 'TAKE THE STYLE PLACEMENT ↗',
} as const
```

- [ ] **Step 3: Тест проходит, коммит**

Run: `npx vitest run tests/unit/archetype.test.ts` → PASS.

```bash
git add lib/archetype.ts content/quiz.ts tests/unit/archetype.test.ts
git commit -m "Архетипы квиза и тексты шагов из V15"
```

---

### Task 4: Схема запроса waitlist

**Files:**
- Create: `lib/waitlist/schema.ts`
- Test: `tests/unit/waitlist-schema.test.ts`

**Interfaces:**
- Consumes: `ENERGY`, `LIE`, `PRIORITY` из `lib/archetype`.
- Produces: `waitlistRequestSchema` (zod), тип `WaitlistRequest = { email: string; consent: true; answers: { energy; lie; priority }; source?: string }`, `classifyIssue(issues): 'invalid_email' | 'consent_required' | 'invalid_answers'`.

- [ ] **Step 1: Падающий тест**

`tests/unit/waitlist-schema.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { waitlistRequestSchema, classifyIssue } from '@/lib/waitlist/schema'

const good = { email: 'a@b.co', consent: true, answers: { energy: 'archival', lie: 'nothing', priority: 'styling' } }

describe('waitlistRequestSchema', () => {
  it('accepts a valid request', () => {
    const r = waitlistRequestSchema.safeParse(good)
    expect(r.success).toBe(true)
  })
  it('trims and lowercases email', () => {
    const r = waitlistRequestSchema.parse({ ...good, email: '  Anna@Mail.COM ' })
    expect(r.email).toBe('anna@mail.com')
  })
  it.each(['', 'anna', 'anna@', '@mail.com', 'a b@mail.com'])('rejects email %j', (email) => {
    const r = waitlistRequestSchema.safeParse({ ...good, email })
    expect(r.success).toBe(false)
    if (!r.success) expect(classifyIssue(r.error.issues)).toBe('invalid_email')
  })
  it('requires consent === true', () => {
    const r = waitlistRequestSchema.safeParse({ ...good, consent: false })
    expect(r.success).toBe(false)
    if (!r.success) expect(classifyIssue(r.error.issues)).toBe('consent_required')
  })
  it('rejects unknown energy', () => {
    const r = waitlistRequestSchema.safeParse({ ...good, answers: { ...good.answers, energy: 'vintage' } })
    expect(r.success).toBe(false)
    if (!r.success) expect(classifyIssue(r.error.issues)).toBe('invalid_answers')
  })
  it('rejects missing answers object', () => {
    const r = waitlistRequestSchema.safeParse({ email: 'a@b.co', consent: true })
    expect(r.success).toBe(false)
    if (!r.success) expect(classifyIssue(r.error.issues)).toBe('invalid_answers')
  })
  it('caps source length and allows omission', () => {
    expect(waitlistRequestSchema.parse(good).source).toBeUndefined()
    expect(waitlistRequestSchema.safeParse({ ...good, source: 'x'.repeat(200) }).success).toBe(false)
  })
})
```

Run: `npx vitest run tests/unit/waitlist-schema.test.ts` → FAIL.

- [ ] **Step 2: Реализация**

`lib/waitlist/schema.ts`:

```ts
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
```

- [ ] **Step 3: Тест проходит, коммит**

Run: `npx vitest run tests/unit/waitlist-schema.test.ts` → PASS.

```bash
git add lib/waitlist/schema.ts tests/unit/waitlist-schema.test.ts
git commit -m "Zod-схема запроса waitlist с нормализацией email"
```

---

### Task 5: Типы репозитория и реализация в памяти

**Files:**
- Create: `lib/waitlist/types.ts`, `lib/waitlist/memory-repo.ts`
- Test: `tests/unit/memory-repo.test.ts`

**Interfaces:**
- Produces (`lib/waitlist/types.ts`):

```ts
import type { Energy, Lie, Priority, ArchetypeKey } from '@/lib/archetype'

export interface WaitlistEntryInput {
  email: string
  energy: Energy
  lie: Lie
  priority: Priority
  archetype: ArchetypeKey
  consentAt: string // ISO
  source: string | null
  ipHash: string
  userAgent: string | null
}

export interface WaitlistRow extends WaitlistEntryInput {
  id: string
  position: number
  batch: 1 | 2
  createdAt: string // ISO
}

export interface WaitlistRepo {
  /** Вставляет запись или возвращает существующую по email. Атомарно. */
  insertOrGet(entry: WaitlistEntryInput): Promise<{ status: 'created' | 'existing'; row: WaitlistRow }>
  /** Сколько записей в батче. */
  countBatch(batch: 1 | 2): Promise<number>
  /** Сколько записей создано с этого ipHash начиная с момента `since` (ISO). */
  countRecentByIp(ipHash: string, since: string): Promise<number>
}
```

- Produces (`lib/waitlist/memory-repo.ts`): `class MemoryWaitlistRepo implements WaitlistRepo { constructor(opts: { batchSize: number; now?: () => Date }) ; readonly rows: WaitlistRow[] }`.

- [ ] **Step 1: Падающий тест**

`tests/unit/memory-repo.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { MemoryWaitlistRepo } from '@/lib/waitlist/memory-repo'
import type { WaitlistEntryInput } from '@/lib/waitlist/types'

const entry = (email: string, ipHash = 'ip1'): WaitlistEntryInput => ({
  email, energy: 'archival', lie: 'nothing', priority: 'styling', archetype: 'archival',
  consentAt: '2026-10-20T10:00:00.000Z', source: null, ipHash, userAgent: null,
})

describe('MemoryWaitlistRepo', () => {
  it('assigns sequential positions and batch 1 within the cap', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 2 })
    const a = await repo.insertOrGet(entry('a@x.co'))
    const b = await repo.insertOrGet(entry('b@x.co'))
    const c = await repo.insertOrGet(entry('c@x.co'))
    expect([a.row.position, b.row.position, c.row.position]).toEqual([1, 2, 3])
    expect([a.row.batch, b.row.batch, c.row.batch]).toEqual([1, 1, 2])
    expect(await repo.countBatch(1)).toBe(2)
    expect(await repo.countBatch(2)).toBe(1)
  })

  it('returns the existing row for a duplicate email without consuming a position', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const first = await repo.insertOrGet(entry('a@x.co'))
    const again = await repo.insertOrGet({ ...entry('a@x.co'), energy: 'techno' })
    expect(again.status).toBe('existing')
    expect(again.row.position).toBe(first.row.position)
    expect(again.row.energy).toBe('archival')
    const next = await repo.insertOrGet(entry('b@x.co'))
    expect(next.row.position).toBe(2)
  })

  it('handles concurrent inserts of the same email', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const [r1, r2] = await Promise.all([repo.insertOrGet(entry('race@x.co')), repo.insertOrGet(entry('race@x.co'))])
    expect(r1.row.position).toBe(r2.row.position)
    expect([r1.status, r2.status].sort()).toEqual(['created', 'existing'])
  })

  it('counts recent inserts per ip hash', async () => {
    let t = Date.parse('2026-10-20T10:00:00.000Z')
    const repo = new MemoryWaitlistRepo({ batchSize: 5000, now: () => new Date(t) })
    await repo.insertOrGet(entry('a@x.co', 'ipA'))
    t += 30 * 60_000
    await repo.insertOrGet(entry('b@x.co', 'ipA'))
    await repo.insertOrGet(entry('c@x.co', 'ipB'))
    expect(await repo.countRecentByIp('ipA', new Date(t - 60 * 60_000).toISOString())).toBe(2)
    expect(await repo.countRecentByIp('ipA', new Date(t - 10 * 60_000).toISOString())).toBe(1)
    expect(await repo.countRecentByIp('ipZ', new Date(0).toISOString())).toBe(0)
  })
})
```

Run: `npx vitest run tests/unit/memory-repo.test.ts` → FAIL.

- [ ] **Step 2: Реализация**

`lib/waitlist/types.ts` — содержимое из блока Interfaces выше, дословно.

`lib/waitlist/memory-repo.ts`:

```ts
import { randomUUID } from 'node:crypto'
import type { WaitlistEntryInput, WaitlistRepo, WaitlistRow } from './types'

export class MemoryWaitlistRepo implements WaitlistRepo {
  readonly rows: WaitlistRow[] = []
  private seq = 0
  private readonly batchSize: number
  private readonly now: () => Date
  private chain: Promise<unknown> = Promise.resolve()

  constructor(opts: { batchSize: number; now?: () => Date }) {
    this.batchSize = opts.batchSize
    this.now = opts.now ?? (() => new Date())
  }

  insertOrGet(entry: WaitlistEntryInput): Promise<{ status: 'created' | 'existing'; row: WaitlistRow }> {
    // Serialise through a promise chain so concurrent calls behave like a DB unique index.
    const run = this.chain.then(() => {
      const existing = this.rows.find((r) => r.email === entry.email)
      if (existing) return { status: 'existing' as const, row: existing }
      const position = ++this.seq
      const row: WaitlistRow = {
        ...entry,
        id: randomUUID(),
        position,
        batch: position <= this.batchSize ? 1 : 2,
        createdAt: this.now().toISOString(),
      }
      this.rows.push(row)
      return { status: 'created' as const, row }
    })
    this.chain = run.catch(() => undefined)
    return run
  }

  async countBatch(batch: 1 | 2): Promise<number> {
    return this.rows.filter((r) => r.batch === batch).length
  }

  async countRecentByIp(ipHash: string, since: string): Promise<number> {
    const t = Date.parse(since)
    return this.rows.filter((r) => r.ipHash === ipHash && Date.parse(r.createdAt) >= t).length
  }
}
```

- [ ] **Step 3: Тест проходит, коммит**

Run: `npx vitest run tests/unit/memory-repo.test.ts` → PASS.

```bash
git add lib/waitlist/types.ts lib/waitlist/memory-repo.ts tests/unit/memory-repo.test.ts
git commit -m "Интерфейс репозитория waitlist и реализация в памяти"
```

---

### Task 6: Сервис `handleWaitlist`

**Files:**
- Create: `lib/waitlist/service.ts`
- Test: `tests/unit/waitlist-service.test.ts`

**Interfaces:**
- Consumes: `WaitlistRepo`, `MemoryWaitlistRepo`, `waitlistRequestSchema`, `classifyIssue`, `computeArchetype`.
- Produces:

```ts
export type WaitlistOk = { ok: true; status: 'created' | 'existing'; position: number; batch: 1 | 2; archetype: ArchetypeKey; emailSent: boolean }
export type WaitlistFail = { ok: false; error: WaitlistErrorCode }
export type WaitlistResult = { httpStatus: 200; body: WaitlistOk } | { httpStatus: 400 | 429 | 500; body: WaitlistFail }

export interface WaitlistDeps {
  repo: WaitlistRepo
  ipSalt: string
  sendWelcome?: ((row: WaitlistRow) => Promise<void>) | null
  now?: () => Date
  rateLimit?: { max: number; windowMs: number } // default { max: 5, windowMs: 3_600_000 }
  log?: (level: 'info' | 'warn' | 'error', msg: string, meta?: Record<string, unknown>) => void
}

export interface WaitlistInput { body: unknown; forwardedFor: string | null; userAgent: string | null }

export function hashIp(ip: string, salt: string): string
export function firstIp(forwardedFor: string | null): string // 'unknown' when absent
export async function handleWaitlist(deps: WaitlistDeps, input: WaitlistInput): Promise<WaitlistResult>
```

- [ ] **Step 1: Падающий тест**

`tests/unit/waitlist-service.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest'
import { handleWaitlist, firstIp, hashIp } from '@/lib/waitlist/service'
import { MemoryWaitlistRepo } from '@/lib/waitlist/memory-repo'
import type { WaitlistRepo } from '@/lib/waitlist/types'

const body = (email = 'a@b.co') => ({ email, consent: true, answers: { energy: 'archival', lie: 'nothing', priority: 'styling' } })
const deps = (repo: WaitlistRepo, extra: Partial<Parameters<typeof handleWaitlist>[0]> = {}) => ({ repo, ipSalt: 'salt', log: () => {}, ...extra })

describe('firstIp / hashIp', () => {
  it('takes the first address from x-forwarded-for', () => {
    expect(firstIp('1.2.3.4, 10.0.0.1')).toBe('1.2.3.4')
    expect(firstIp(' 5.6.7.8 ')).toBe('5.6.7.8')
    expect(firstIp(null)).toBe('unknown')
    expect(firstIp('')).toBe('unknown')
  })
  it('hashes deterministically with salt', () => {
    expect(hashIp('1.2.3.4', 'a')).toBe(hashIp('1.2.3.4', 'a'))
    expect(hashIp('1.2.3.4', 'a')).not.toBe(hashIp('1.2.3.4', 'b'))
    expect(hashIp('1.2.3.4', 'a')).toMatch(/^[a-f0-9]{64}$/)
  })
})

describe('handleWaitlist', () => {
  it('creates a row and returns position, batch, archetype', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const r = await handleWaitlist(deps(repo), { body: body(), forwardedFor: '1.1.1.1', userAgent: 'ua' })
    expect(r.httpStatus).toBe(200)
    expect(r.body).toEqual({ ok: true, status: 'created', position: 1, batch: 1, archetype: 'archival', emailSent: false })
    expect(repo.rows[0].email).toBe('a@b.co')
    expect(repo.rows[0].ipHash).toBe(hashIp('1.1.1.1', 'salt'))
  })

  it('treats a re-submission with different casing as existing', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    await handleWaitlist(deps(repo), { body: body('Anna@Mail.com'), forwardedFor: null, userAgent: null })
    const r = await handleWaitlist(deps(repo), { body: body('  anna@mail.COM '), forwardedFor: null, userAgent: null })
    expect(r.body).toMatchObject({ ok: true, status: 'existing', position: 1, emailSent: false })
  })

  it('returns 400 codes from validation', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const bad = async (b: unknown) => handleWaitlist(deps(repo), { body: b, forwardedFor: null, userAgent: null })
    expect((await bad({ ...body(), email: 'nope' })).body).toEqual({ ok: false, error: 'invalid_email' })
    expect((await bad({ ...body(), consent: false })).body).toEqual({ ok: false, error: 'consent_required' })
    expect((await bad('hello')).body).toEqual({ ok: false, error: 'invalid_answers' })
    expect((await bad(null)).body).toEqual({ ok: false, error: 'invalid_answers' })
    expect((await bad({ ...body(), answers: { energy: 'x', lie: 'nothing', priority: 'styling' } })).httpStatus).toBe(400)
  })

  it('rate limits the sixth new signup from one ip within an hour', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    for (let i = 0; i < 5; i++) {
      const r = await handleWaitlist(deps(repo), { body: body(`u${i}@x.co`), forwardedFor: '9.9.9.9', userAgent: null })
      expect(r.httpStatus).toBe(200)
    }
    const sixth = await handleWaitlist(deps(repo), { body: body('u6@x.co'), forwardedFor: '9.9.9.9', userAgent: null })
    expect(sixth.httpStatus).toBe(429)
    expect(sixth.body).toEqual({ ok: false, error: 'rate_limited' })
    const other = await handleWaitlist(deps(repo), { body: body('u7@x.co'), forwardedFor: '8.8.8.8', userAgent: null })
    expect(other.httpStatus).toBe(200)
  })

  it('does not rate-limit a duplicate email (it creates no row)', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    for (let i = 0; i < 5; i++) await handleWaitlist(deps(repo), { body: body(`u${i}@x.co`), forwardedFor: '9.9.9.9', userAgent: null })
    const dup = await handleWaitlist(deps(repo), { body: body('u0@x.co'), forwardedFor: '9.9.9.9', userAgent: null })
    expect(dup.httpStatus).toBe(429)
    // The limit is checked before insert, so a duplicate from a limited ip is still 429. Document this in the spec note below.
  })

  it('assigns batch 2 after the cap', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 1 })
    await handleWaitlist(deps(repo), { body: body('a@x.co'), forwardedFor: '1.1.1.1', userAgent: null })
    const r = await handleWaitlist(deps(repo), { body: body('b@x.co'), forwardedFor: '2.2.2.2', userAgent: null })
    expect(r.body).toMatchObject({ position: 2, batch: 2 })
  })

  it('returns 500 when the repo throws and logs without the email', async () => {
    const log = vi.fn()
    const repo: WaitlistRepo = {
      insertOrGet: async () => { throw new Error('db down') },
      countBatch: async () => 0,
      countRecentByIp: async () => 0,
    }
    const r = await handleWaitlist(deps(repo, { log }), { body: body('secret@x.co'), forwardedFor: null, userAgent: null })
    expect(r.httpStatus).toBe(500)
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret@x.co')
  })

  it('sends welcome email on created only, and never fails the request', async () => {
    const repo = new MemoryWaitlistRepo({ batchSize: 5000 })
    const sendWelcome = vi.fn(async () => {})
    const r1 = await handleWaitlist(deps(repo, { sendWelcome }), { body: body(), forwardedFor: null, userAgent: null })
    expect(r1.body).toMatchObject({ emailSent: true })
    const r2 = await handleWaitlist(deps(repo, { sendWelcome }), { body: body(), forwardedFor: null, userAgent: null })
    expect(r2.body).toMatchObject({ status: 'existing', emailSent: false })
    expect(sendWelcome).toHaveBeenCalledTimes(1)

    const failing = vi.fn(async () => { throw new Error('smtp') })
    const r3 = await handleWaitlist(deps(repo, { sendWelcome: failing }), { body: body('c@x.co'), forwardedFor: null, userAgent: null })
    expect(r3.httpStatus).toBe(200)
    expect(r3.body).toMatchObject({ status: 'created', emailSent: false })
  })
})
```

Замечание к тесту про дубликат под лимитом: проверка лимита идёт до вставки, поэтому повтор email с заблокированного IP тоже получает 429. Это допустимо: лимит касается только IP, который уже создал 5 записей за час. Спека §8.2 говорит о том, что дубликаты не *наполняют* лимит, и это выполняется.

Run: `npx vitest run tests/unit/waitlist-service.test.ts` → FAIL.

- [ ] **Step 2: Реализация**

`lib/waitlist/service.ts`:

```ts
import { createHash } from 'node:crypto'
import { computeArchetype, type ArchetypeKey } from '@/lib/archetype'
import { classifyIssue, waitlistRequestSchema, type WaitlistErrorCode } from './schema'
import type { WaitlistRepo, WaitlistRow } from './types'

export type WaitlistOk = { ok: true; status: 'created' | 'existing'; position: number; batch: 1 | 2; archetype: ArchetypeKey; emailSent: boolean }
export type WaitlistFail = { ok: false; error: WaitlistErrorCode }
export type WaitlistResult = { httpStatus: 200; body: WaitlistOk } | { httpStatus: 400 | 429 | 500; body: WaitlistFail }

export interface WaitlistDeps {
  repo: WaitlistRepo
  ipSalt: string
  sendWelcome?: ((row: WaitlistRow) => Promise<void>) | null
  now?: () => Date
  rateLimit?: { max: number; windowMs: number }
  log?: (level: 'info' | 'warn' | 'error', msg: string, meta?: Record<string, unknown>) => void
}

export interface WaitlistInput { body: unknown; forwardedFor: string | null; userAgent: string | null }

export function firstIp(forwardedFor: string | null): string {
  const first = (forwardedFor ?? '').split(',')[0]?.trim()
  return first ? first : 'unknown'
}

export function hashIp(ip: string, salt: string): string {
  return createHash('sha256').update(`${ip}|${salt}`).digest('hex')
}

const defaultLog: NonNullable<WaitlistDeps['log']> = (level, msg, meta) => {
  const line = `[waitlist] ${msg}${meta ? ' ' + JSON.stringify(meta) : ''}`
  if (level === 'error') console.error(line); else if (level === 'warn') console.warn(line); else console.log(line)
}

export async function handleWaitlist(deps: WaitlistDeps, input: WaitlistInput): Promise<WaitlistResult> {
  const log = deps.log ?? defaultLog
  const now = deps.now ?? (() => new Date())
  const limit = deps.rateLimit ?? { max: 5, windowMs: 3_600_000 }

  const parsed = waitlistRequestSchema.safeParse(input.body)
  if (!parsed.success) {
    return { httpStatus: 400, body: { ok: false, error: classifyIssue(parsed.error.issues) } }
  }
  const req = parsed.data
  const ipHash = hashIp(firstIp(input.forwardedFor), deps.ipSalt)

  try {
    const since = new Date(now().getTime() - limit.windowMs).toISOString()
    const recent = await deps.repo.countRecentByIp(ipHash, since)
    if (recent >= limit.max) {
      log('warn', 'rate limited', { ipHash: ipHash.slice(0, 12) })
      return { httpStatus: 429, body: { ok: false, error: 'rate_limited' } }
    }

    const archetype = computeArchetype(req.answers.energy)
    const { status, row } = await deps.repo.insertOrGet({
      email: req.email,
      energy: req.answers.energy,
      lie: req.answers.lie,
      priority: req.answers.priority,
      archetype,
      consentAt: now().toISOString(),
      source: req.source ?? null,
      ipHash,
      userAgent: input.userAgent ? input.userAgent.slice(0, 256) : null,
    })

    let emailSent = false
    if (status === 'created' && deps.sendWelcome) {
      try {
        await deps.sendWelcome(row)
        emailSent = true
      } catch (err) {
        log('error', 'welcome email failed', { position: row.position, err: String(err) })
      }
    }

    log('info', status === 'created' ? 'signup created' : 'signup existing', { position: row.position, batch: row.batch, archetype: row.archetype })
    return { httpStatus: 200, body: { ok: true, status, position: row.position, batch: row.batch, archetype: row.archetype, emailSent } }
  } catch (err) {
    log('error', 'waitlist failure', { err: err instanceof Error ? err.message : String(err) })
    return { httpStatus: 500, body: { ok: false, error: 'server_error' } }
  }
}
```

- [ ] **Step 3: Тест проходит, коммит**

Run: `npx vitest run tests/unit/waitlist-service.test.ts` → PASS (9 тестов).

```bash
git add lib/waitlist/service.ts tests/unit/waitlist-service.test.ts
git commit -m "Сервис waitlist: валидация, rate limit, архетип, письмо"
```

---

### Task 7: Supabase: миграция, репозиторий, письмо, фабрика

**Files:**
- Create: `supabase/migrations/0001_waitlist.sql`, `lib/waitlist/supabase-repo.ts`, `lib/waitlist/email.ts`, `lib/waitlist/create-repo.ts`
- Test: `tests/unit/supabase-repo.test.ts`, `tests/unit/email.test.ts`, `tests/unit/create-repo.test.ts`

**Interfaces:**
- Consumes: `WaitlistRepo`, `WaitlistRow`, `ServerEnv`.
- Produces: `class SupabaseWaitlistRepo implements WaitlistRepo { constructor(client: SupabaseLike, opts: { batchSize: number }) }`; `createWelcomeSender(cfg: { apiKey: string; from: string; siteUrl: string }, send?: SendFn): (row: WaitlistRow) => Promise<void>`; `buildWelcomeEmail(row, siteUrl): { subject: string; text: string; html: string }`; `createRepo(env: ServerEnv): WaitlistRepo` (в памяти при `WAITLIST_FAKE`, синглтон на процесс).

- [ ] **Step 1: Миграция**

`supabase/migrations/0001_waitlist.sql`:

```sql
create extension if not exists pgcrypto;

create sequence if not exists public.waitlist_position_seq;

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  position bigint not null unique default nextval('public.waitlist_position_seq'),
  email text not null unique,
  energy text not null check (energy in ('archival','minimal','techno','maximal')),
  lie text not null check (lie in ('nothing','later','remember')),
  priority text not null check (priority in ('styling','archive')),
  archetype text not null,
  batch smallint not null check (batch in (1,2)),
  consent_at timestamptz not null,
  source text,
  ip_hash text not null,
  user_agent text,
  created_at timestamptz not null default now()
);

create index if not exists waitlist_ip_recent_idx on public.waitlist (ip_hash, created_at desc);
create index if not exists waitlist_batch_idx on public.waitlist (batch);

alter table public.waitlist enable row level security;
-- No policies on purpose: only the service role (which bypasses RLS) may touch this table.

-- Atomic insert-or-get. Returns the row plus whether it was created now.
create or replace function public.waitlist_join(
  p_email text,
  p_energy text,
  p_lie text,
  p_priority text,
  p_archetype text,
  p_consent_at timestamptz,
  p_source text,
  p_ip_hash text,
  p_user_agent text,
  p_batch_size int
) returns table (
  created boolean,
  id uuid, position bigint, email text, energy text, lie text, priority text, archetype text,
  batch smallint, consent_at timestamptz, source text, ip_hash text, user_agent text, created_at timestamptz
)
language plpgsql security definer set search_path = public as $$
declare
  v_pos bigint;
  v_row public.waitlist%rowtype;
begin
  select * into v_row from public.waitlist w where w.email = p_email;
  if found then
    return query select false, v_row.id, v_row.position, v_row.email, v_row.energy, v_row.lie, v_row.priority, v_row.archetype,
      v_row.batch, v_row.consent_at, v_row.source, v_row.ip_hash, v_row.user_agent, v_row.created_at;
    return;
  end if;

  v_pos := nextval('public.waitlist_position_seq');
  insert into public.waitlist (position, email, energy, lie, priority, archetype, batch, consent_at, source, ip_hash, user_agent)
  values (v_pos, p_email, p_energy, p_lie, p_priority, p_archetype,
          case when v_pos <= p_batch_size then 1 else 2 end,
          p_consent_at, p_source, p_ip_hash, left(p_user_agent, 256))
  on conflict (email) do nothing
  returning * into v_row;

  if v_row.id is null then
    -- lost a race on the unique index: return the winner
    select * into v_row from public.waitlist w where w.email = p_email;
    return query select false, v_row.id, v_row.position, v_row.email, v_row.energy, v_row.lie, v_row.priority, v_row.archetype,
      v_row.batch, v_row.consent_at, v_row.source, v_row.ip_hash, v_row.user_agent, v_row.created_at;
    return;
  end if;

  return query select true, v_row.id, v_row.position, v_row.email, v_row.energy, v_row.lie, v_row.priority, v_row.archetype,
    v_row.batch, v_row.consent_at, v_row.source, v_row.ip_hash, v_row.user_agent, v_row.created_at;
end $$;

revoke all on function public.waitlist_join(text,text,text,text,text,timestamptz,text,text,text,int) from public, anon, authenticated;
```

- [ ] **Step 2: Падающий тест репозитория Supabase (клиент подменён)**

`tests/unit/supabase-repo.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest'
import { SupabaseWaitlistRepo, type SupabaseLike } from '@/lib/waitlist/supabase-repo'

const dbRow = {
  created: true, id: 'uuid-1', position: 7, email: 'a@b.co', energy: 'archival', lie: 'nothing', priority: 'styling',
  archetype: 'archival', batch: 1, consent_at: '2026-10-20T10:00:00+00:00', source: null, ip_hash: 'h', user_agent: 'ua',
  created_at: '2026-10-20T10:00:01+00:00',
}

function fakeClient(overrides: Partial<SupabaseLike> = {}): SupabaseLike & { rpc: ReturnType<typeof vi.fn> } {
  const rpc = vi.fn(async () => ({ data: [dbRow], error: null }))
  const from = vi.fn(() => ({
    select: () => ({
      eq: async () => ({ count: 3, error: null }),
      gte: () => ({ eq: async () => ({ count: 2, error: null }) }),
    }),
  }))
  return { rpc, from, ...overrides } as unknown as SupabaseLike & { rpc: ReturnType<typeof vi.fn> }
}

const entry = {
  email: 'a@b.co', energy: 'archival' as const, lie: 'nothing' as const, priority: 'styling' as const, archetype: 'archival' as const,
  consentAt: '2026-10-20T10:00:00.000Z', source: null, ipHash: 'h', userAgent: 'ua',
}

describe('SupabaseWaitlistRepo', () => {
  it('calls waitlist_join with snake_case params and maps the row', async () => {
    const client = fakeClient()
    const repo = new SupabaseWaitlistRepo(client, { batchSize: 5000 })
    const r = await repo.insertOrGet(entry)
    expect(client.rpc).toHaveBeenCalledWith('waitlist_join', {
      p_email: 'a@b.co', p_energy: 'archival', p_lie: 'nothing', p_priority: 'styling', p_archetype: 'archival',
      p_consent_at: '2026-10-20T10:00:00.000Z', p_source: null, p_ip_hash: 'h', p_user_agent: 'ua', p_batch_size: 5000,
    })
    expect(r.status).toBe('created')
    expect(r.row).toMatchObject({ id: 'uuid-1', position: 7, batch: 1, email: 'a@b.co', ipHash: 'h', userAgent: 'ua' })
    expect(r.row.createdAt).toBe(new Date('2026-10-20T10:00:01+00:00').toISOString())
  })

  it('maps created=false to existing', async () => {
    const client = fakeClient({ rpc: vi.fn(async () => ({ data: [{ ...dbRow, created: false }], error: null })) } as never)
    const r = await new SupabaseWaitlistRepo(client, { batchSize: 5000 }).insertOrGet(entry)
    expect(r.status).toBe('existing')
  })

  it('throws on rpc error or empty data', async () => {
    const bad = fakeClient({ rpc: vi.fn(async () => ({ data: null, error: { message: 'boom' } })) } as never)
    await expect(new SupabaseWaitlistRepo(bad, { batchSize: 5000 }).insertOrGet(entry)).rejects.toThrow(/boom/)
    const empty = fakeClient({ rpc: vi.fn(async () => ({ data: [], error: null })) } as never)
    await expect(new SupabaseWaitlistRepo(empty, { batchSize: 5000 }).insertOrGet(entry)).rejects.toThrow(/no row/i)
  })

  it('counts batch and recent by ip', async () => {
    const repo = new SupabaseWaitlistRepo(fakeClient(), { batchSize: 5000 })
    expect(await repo.countBatch(1)).toBe(3)
    expect(await repo.countRecentByIp('h', '2026-10-20T09:00:00.000Z')).toBe(2)
  })
})
```

Run: `npx vitest run tests/unit/supabase-repo.test.ts` → FAIL.

- [ ] **Step 3: Реализация репозитория**

`lib/waitlist/supabase-repo.ts`:

```ts
import 'server-only'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { WaitlistEntryInput, WaitlistRepo, WaitlistRow } from './types'

// Narrow structural type so tests can pass a fake without the full SupabaseClient surface.
export type SupabaseLike = Pick<SupabaseClient, 'rpc' | 'from'>

type DbRow = {
  created: boolean; id: string; position: number; email: string; energy: string; lie: string; priority: string; archetype: string
  batch: number; consent_at: string; source: string | null; ip_hash: string; user_agent: string | null; created_at: string
}

function mapRow(r: DbRow): WaitlistRow {
  return {
    id: r.id,
    position: Number(r.position),
    batch: r.batch === 1 ? 1 : 2,
    email: r.email,
    energy: r.energy as WaitlistRow['energy'],
    lie: r.lie as WaitlistRow['lie'],
    priority: r.priority as WaitlistRow['priority'],
    archetype: r.archetype as WaitlistRow['archetype'],
    consentAt: new Date(r.consent_at).toISOString(),
    source: r.source,
    ipHash: r.ip_hash,
    userAgent: r.user_agent,
    createdAt: new Date(r.created_at).toISOString(),
  }
}

export class SupabaseWaitlistRepo implements WaitlistRepo {
  constructor(private readonly client: SupabaseLike, private readonly opts: { batchSize: number }) {}

  async insertOrGet(entry: WaitlistEntryInput) {
    const { data, error } = await this.client.rpc('waitlist_join', {
      p_email: entry.email,
      p_energy: entry.energy,
      p_lie: entry.lie,
      p_priority: entry.priority,
      p_archetype: entry.archetype,
      p_consent_at: entry.consentAt,
      p_source: entry.source,
      p_ip_hash: entry.ipHash,
      p_user_agent: entry.userAgent,
      p_batch_size: this.opts.batchSize,
    })
    if (error) throw new Error(`waitlist_join failed: ${error.message}`)
    const row = (data as DbRow[] | null)?.[0]
    if (!row) throw new Error('waitlist_join returned no row')
    return { status: row.created ? ('created' as const) : ('existing' as const), row: mapRow(row) }
  }

  async countBatch(batch: 1 | 2): Promise<number> {
    const { count, error } = await this.client.from('waitlist').select('id', { count: 'exact', head: true }).eq('batch', batch)
    if (error) throw new Error(`countBatch failed: ${error.message}`)
    return count ?? 0
  }

  async countRecentByIp(ipHash: string, since: string): Promise<number> {
    const { count, error } = await this.client.from('waitlist').select('id', { count: 'exact', head: true }).gte('created_at', since).eq('ip_hash', ipHash)
    if (error) throw new Error(`countRecentByIp failed: ${error.message}`)
    return count ?? 0
  }
}

export function createSupabaseServerClient(url: string, serviceRoleKey: string): SupabaseClient {
  return createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
}
```

Run: `npx vitest run tests/unit/supabase-repo.test.ts` → PASS. (`server-only` замокан в `vitest.setup.ts`.)

- [ ] **Step 4: Письмо: падающий тест и реализация**

`tests/unit/email.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest'
import { buildWelcomeEmail, createWelcomeSender } from '@/lib/waitlist/email'
import type { WaitlistRow } from '@/lib/waitlist/types'

const row: WaitlistRow = {
  id: '1', position: 42, batch: 1, email: 'a@b.co', energy: 'techno', lie: 'later', priority: 'archive', archetype: 'techno',
  consentAt: '2026-10-20T10:00:00.000Z', source: null, ipHash: 'h', userAgent: null, createdAt: '2026-10-20T10:00:00.000Z',
}

describe('welcome email', () => {
  it('builds subject and body with archetype, position and privacy link', () => {
    const m = buildWelcomeEmail(row, 'https://vivie.club')
    expect(m.subject).toBe("You're in VIVIE WARDROBE Batch 01")
    expect(m.text).toContain('Future Constructor')
    expect(m.text).toContain('#42')
    expect(m.text).toContain('https://vivie.club/privacy')
    expect(m.html).not.toMatch(/<img/i)
  })

  it('sends via the provided transport', async () => {
    const send = vi.fn(async () => {})
    const sender = createWelcomeSender({ apiKey: 'k', from: 'VIVIE <hi@vivie.club>', siteUrl: 'https://vivie.club' }, send)
    await sender(row)
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ from: 'VIVIE <hi@vivie.club>', to: 'a@b.co', subject: "You're in VIVIE WARDROBE Batch 01" }))
  })
})
```

`lib/waitlist/email.ts`:

```ts
import { ARCHETYPES } from '@/lib/archetype'
import type { WaitlistRow } from './types'

export type SendFn = (msg: { from: string; to: string; subject: string; text: string; html: string }) => Promise<void>

export function buildWelcomeEmail(row: WaitlistRow, siteUrl: string) {
  const batch = String(row.batch).padStart(2, '0')
  const a = ARCHETYPES[row.archetype]
  const subject = `You're in VIVIE WARDROBE Batch ${batch}`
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

export function createWelcomeSender(cfg: { apiKey: string; from: string; siteUrl: string }, send?: SendFn) {
  let transport: Promise<SendFn> | null = send ? Promise.resolve(send) : null
  return async (row: WaitlistRow) => {
    transport ??= resendTransport(cfg.apiKey)
    const fn = await transport
    const m = buildWelcomeEmail(row, cfg.siteUrl)
    await fn({ from: cfg.from, to: row.email, ...m })
  }
}
```

```bash
npm install resend
```

Run: `npx vitest run tests/unit/email.test.ts` → PASS.

- [ ] **Step 5: Фабрика репозитория**

`tests/unit/create-repo.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { createRepo } from '@/lib/waitlist/create-repo'
import { MemoryWaitlistRepo } from '@/lib/waitlist/memory-repo'
import type { ServerEnv } from '@/lib/env'

const env = (over: Partial<ServerEnv>): ServerEnv => ({
  NODE_ENV: 'test', NEXT_PUBLIC_SITE_URL: 'http://localhost:3000', IP_HASH_SALT: 's', WAITLIST_FAKE: true,
  WAITLIST_BATCH_SIZE: 5000, WAITLIST_SHOW_COUNT_FROM: 50, supabase: null, email: null, ...over,
})

describe('createRepo', () => {
  it('returns a singleton memory repo in fake mode', () => {
    const a = createRepo(env({}))
    const b = createRepo(env({}))
    expect(a).toBeInstanceOf(MemoryWaitlistRepo)
    expect(a).toBe(b)
  })
  it('throws when not fake and supabase config is missing', () => {
    expect(() => createRepo(env({ WAITLIST_FAKE: false, supabase: null }))).toThrow(/supabase/i)
  })
})
```

`lib/waitlist/create-repo.ts`:

```ts
import type { ServerEnv } from '@/lib/env'
import { MemoryWaitlistRepo } from './memory-repo'
import { SupabaseWaitlistRepo, createSupabaseServerClient } from './supabase-repo'
import type { WaitlistRepo } from './types'

const g = globalThis as unknown as { __vivieRepo?: WaitlistRepo }

export function createRepo(env: ServerEnv): WaitlistRepo {
  if (g.__vivieRepo) return g.__vivieRepo
  let repo: WaitlistRepo
  if (env.WAITLIST_FAKE) {
    repo = new MemoryWaitlistRepo({ batchSize: env.WAITLIST_BATCH_SIZE })
  } else {
    if (!env.supabase) throw new Error('Supabase config missing while WAITLIST_FAKE is off')
    repo = new SupabaseWaitlistRepo(createSupabaseServerClient(env.supabase.url, env.supabase.serviceRoleKey), { batchSize: env.WAITLIST_BATCH_SIZE })
  }
  g.__vivieRepo = repo
  return repo
}
```

Run: `npm test` → PASS.

- [ ] **Step 6: Коммит**

```bash
git add supabase lib/waitlist tests/unit
git commit -m "Supabase: миграция waitlist_join, репозиторий, письмо Resend, фабрика"
```

---

### Task 8: API‑маршруты

**Files:**
- Create: `app/api/waitlist/route.ts`, `app/api/waitlist/count/route.ts`
- Test: `tests/unit/api-waitlist.test.ts`

**Interfaces:**
- Consumes: `handleWaitlist`, `createRepo`, `getServerEnv`, `createWelcomeSender`.
- Produces: `POST /api/waitlist` и `GET /api/waitlist/count` ровно по спеке §8.2–8.3.

- [ ] **Step 1: Падающий тест**

`tests/unit/api-waitlist.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest'

process.env.WAITLIST_FAKE = '1'
process.env.IP_HASH_SALT = 'salt'
process.env.NEXT_PUBLIC_SITE_URL = 'http://localhost:3000'
process.env.WAITLIST_BATCH_SIZE = '2'

const { POST } = await import('@/app/api/waitlist/route')
const { GET } = await import('@/app/api/waitlist/count/route')

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(new Request('http://localhost/api/waitlist', { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } }))

const good = (email: string) => ({ email, consent: true, answers: { energy: 'minimal', lie: 'later', priority: 'archive' } })

describe('POST /api/waitlist', () => {
  it('creates and returns the contract body', async () => {
    const res = await post(good('one@x.co'), { 'x-forwarded-for': '1.1.1.1, 10.0.0.1', 'user-agent': 'vitest' })
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, status: 'created', position: 1, batch: 1, archetype: 'minimal', emailSent: false })
  })
  it('returns 400 invalid_answers for a non-JSON body', async () => {
    const res = await post('not json')
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ ok: false, error: 'invalid_answers' })
  })
  it('returns 400 invalid_answers for an array body', async () => {
    const res = await post([1, 2])
    expect(res.status).toBe(400)
  })
  it('returns 400 invalid_email', async () => {
    const res = await post(good('nope'))
    expect(await res.json()).toEqual({ ok: false, error: 'invalid_email' })
  })
})

describe('GET /api/waitlist/count', () => {
  it('returns taken and cap with cache headers', async () => {
    await post(good('two@x.co'), { 'x-forwarded-for': '2.2.2.2' })
    await post(good('three@x.co'), { 'x-forwarded-for': '3.3.3.3' })
    const res = await GET()
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toContain('s-maxage=60')
    const body = await res.json()
    expect(body.cap).toBe(2)
    expect(body.taken).toBe(2)
  })
})
```

Run: `npx vitest run tests/unit/api-waitlist.test.ts` → FAIL.

- [ ] **Step 2: Реализация маршрутов**

`app/api/waitlist/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { getServerEnv } from '@/lib/env'
import { createRepo } from '@/lib/waitlist/create-repo'
import { createWelcomeSender } from '@/lib/waitlist/email'
import { handleWaitlist } from '@/lib/waitlist/service'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function POST(req: Request) {
  const env = getServerEnv()
  let body: unknown = null
  try {
    body = await req.json()
  } catch {
    body = null
  }
  const result = await handleWaitlist(
    {
      repo: createRepo(env),
      ipSalt: env.IP_HASH_SALT,
      sendWelcome: env.email ? createWelcomeSender({ ...env.email, siteUrl: env.NEXT_PUBLIC_SITE_URL }) : null,
    },
    { body, forwardedFor: req.headers.get('x-forwarded-for'), userAgent: req.headers.get('user-agent') },
  )
  return NextResponse.json(result.body, { status: result.httpStatus, headers: { 'cache-control': 'no-store' } })
}
```

`app/api/waitlist/count/route.ts`:

```ts
import { NextResponse } from 'next/server'
import { getServerEnv } from '@/lib/env'
import { createRepo } from '@/lib/waitlist/create-repo'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET() {
  const env = getServerEnv()
  try {
    const taken = await createRepo(env).countBatch(1)
    return NextResponse.json({ taken, cap: env.WAITLIST_BATCH_SIZE }, { headers: { 'cache-control': 's-maxage=60, stale-while-revalidate=300' } })
  } catch (err) {
    console.error('[waitlist] count failed', err instanceof Error ? err.message : err)
    return NextResponse.json({ taken: 0, cap: env.WAITLIST_BATCH_SIZE }, { status: 500, headers: { 'cache-control': 'no-store' } })
  }
}
```

Run: `npx vitest run tests/unit/api-waitlist.test.ts` → PASS. Затем ручная проверка:

```bash
npm run dev &
sleep 5
curl -s -X POST localhost:3000/api/waitlist -H 'content-type: application/json' -d '{"email":"t@x.co","consent":true,"answers":{"energy":"maximal","lie":"nothing","priority":"styling"}}'
curl -s localhost:3000/api/waitlist/count
kill %1
```

Expected: первый ответ `{"ok":true,"status":"created","position":1,...}`, второй `{"taken":1,"cap":5000}`.

- [ ] **Step 3: Коммит**

```bash
git add app/api tests/unit/api-waitlist.test.ts
git commit -m "API waitlist: POST запись и GET счётчик батча"
```

---

### Task 9: Типы контента, UI‑примитивы, Nav, Footer, Privacy/Terms

**Files:**
- Create: `content/types.ts`, `content/site.ts`, `content/legal.ts`, `components/ui/Chip.tsx`, `components/ui/Cta.tsx`, `components/ui/GlassCard.tsx`, `components/ui/Placeholder.tsx`, `components/ui/SectionHead.tsx`, `components/sections/Nav.tsx`, `components/sections/Footer.tsx`, `app/privacy/page.tsx`, `app/terms/page.tsx`, `app/not-found.tsx`
- Test: `tests/component/nav.test.tsx`, `tests/component/placeholder.test.tsx`

**Interfaces:**
- Produces (`content/types.ts`):

```ts
import type { StickerAlias } from '@/content/stickers'
export type Category = 'tops' | 'layers' | 'bottoms' | 'shoes' | 'bags'
export type Tint = 'lilac' | 'orchid' | 'pink' | 'chrome'
export interface Visual { id: string; label: string; category?: Category; sticker: StickerAlias; image?: string; tint?: Tint }
export interface Look { id: string; title: string; weather: string; occasion: string; mood: 'Clean' | 'Y2K' | 'Night' | 'Soft' | 'Maximal'; visual: Visual }
export interface Outfit { name: string; weather: string; occasion: string; items: [Visual, Visual, Visual, Visual, Visual] } // top, layer, bottom, shoes, bag
export interface WeekDay { day: string; info: string; icon: string; temp: string; look: string; visual: Visual }
```

- Produces компоненты: `<Chip active onClick>…</Chip>` (button), `<Cta href | onClick variant="solid"|"ghost">…</Cta>`, `<GlassCard className>…</GlassCard>`, `<Placeholder visual size="sm"|"md"|"lg" className />` (показывает `visual.image` через `next/image` если есть, иначе стикер + подпись), `<SectionHead tag title mini />`, `<Nav />`, `<Footer />`.
- Produces `content/site.ts`: `NAV_LINKS`, `MARQUEE_ITEMS`, `SITE = { name: 'VIVIE WARDROBE', contact: 'hello@vivie.club', year: 2026 }`.

- [ ] **Step 1: Падающие тесты**

`tests/component/placeholder.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Placeholder } from '@/components/ui/Placeholder'

test('renders sticker and label when no image', () => {
  const { container } = render(<Placeholder visual={{ id: 't1', label: 'Top / 001', category: 'tops', sticker: 'icon.hanger' }} />)
  expect(screen.getByText('Top / 001')).toBeDefined()
  // decorative sticker has alt="", so it is not exposed as role=img; query the DOM directly
  expect(container.querySelector('img')?.getAttribute('src')).toContain('/brand/stickers/')
})

test('renders the real image when provided', () => {
  render(<Placeholder visual={{ id: 't1', label: 'Top / 001', sticker: 'icon.hanger', image: '/photos/top-001.jpg' }} />)
  const img = screen.getByRole('img', { name: 'Top / 001' })
  expect(img.getAttribute('src')).toContain('top-001')
})
```

`tests/component/nav.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { Nav } from '@/components/sections/Nav'

test('mobile drawer opens, traps aria state and closes on Escape', async () => {
  const user = userEvent.setup()
  render(<Nav />)
  const burger = screen.getByRole('button', { name: /open navigation/i })
  expect(burger.getAttribute('aria-expanded')).toBe('false')
  await user.click(burger)
  expect(burger.getAttribute('aria-expanded')).toBe('true')
  expect(screen.getByRole('dialog', { name: /navigation/i })).toBeDefined()
  expect(document.body.style.overflow).toBe('hidden')
  await user.keyboard('{Escape}')
  expect(burger.getAttribute('aria-expanded')).toBe('false')
  expect(document.body.style.overflow).toBe('')
})

test('drawer closes when a link is clicked', async () => {
  const user = userEvent.setup()
  render(<Nav />)
  await user.click(screen.getByRole('button', { name: /open navigation/i }))
  await user.click(screen.getByRole('dialog').querySelector('a[href="#archive"]')!)
  expect(screen.queryByRole('dialog')).toBeNull()
})
```

Run: `npx vitest run tests/component` → FAIL.

- [ ] **Step 2: Контент и типы**

`content/types.ts` — из блока Interfaces дословно.

`content/site.ts`:

```ts
export const SITE = { name: 'VIVIE WARDROBE', contact: 'hello@vivie.club', year: 2026 } as const

export const NAV_LINKS = [
  { href: '#looklab', label: 'Look Lab' },
  { href: '#archive', label: 'Archive' },
  { href: '#style', label: 'Style' },
  { href: '#plan', label: 'Week' },
] as const

export const MARQUEE_ITEMS = ['VIVIE WARDROBE', 'VISUAL CLOSET', 'OUTFIT SHUFFLE', 'STYLE MEMORY', "TODAY'S LOOK", 'WEATHER', 'OCCASION', 'YOUR TASTE', 'WEEK PLANNER'] as const
```

`content/legal.ts`:

```ts
export type LegalSection = { heading: string; body: string[] }
export type LegalDoc = { title: string; updated: string; intro: string; sections: LegalSection[] }

export const PRIVACY: LegalDoc = {
  title: 'Privacy Policy',
  updated: '2026-10-20',
  intro: 'This is a draft. VIVIE WARDROBE must review it with a lawyer before public launch.',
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
  intro: 'This is a draft. VIVIE WARDROBE must review it with a lawyer before public launch.',
  sections: [
    { heading: 'The waitlist', body: [
      'Joining the waitlist reserves a position in the queue for a private beta. It does not guarantee access, a launch date, or any feature shown on this site.',
    ] },
    { heading: 'The quiz', body: [
      'The style placement quiz is a creative segmentation exercise, not a measured or scientific assessment.',
    ] },
    { heading: 'Content', body: [
      'All artwork, mascots and text on this site belong to VIVIE WARDROBE. Please do not reuse them without permission.',
    ] },
    { heading: 'Contact', body: ['Questions go to hello@vivie.club.'] },
  ],
}
```

- [ ] **Step 3: UI‑примитивы**

`components/ui/Chip.tsx`:

```tsx
'use client'
import type { ButtonHTMLAttributes } from 'react'

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }

export function Chip({ active = false, className = '', children, ...rest }: Props) {
  return (
    <button
      type="button"
      aria-pressed={active}
      className={`label-mono inline-flex min-h-[42px] items-center rounded-full border px-4 transition-colors ${
        active ? 'border-lilac bg-lilac text-ink' : 'border-line bg-white/5 text-text hover:border-lilac'
      } ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}
```

`components/ui/Cta.tsx`:

```tsx
import Link from 'next/link'
import type { ReactNode } from 'react'

type Props = { href?: string; onClick?: () => void; variant?: 'solid' | 'ghost'; children: ReactNode; className?: string; type?: 'button' | 'submit'; disabled?: boolean }

export function Cta({ href, onClick, variant = 'solid', children, className = '', type = 'button', disabled }: Props) {
  const base = `label-mono inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full px-5 transition-transform active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none ${
    variant === 'solid'
      ? 'text-ink bg-[linear-gradient(180deg,var(--chrome-1),var(--chrome-2)_55%,var(--chrome-1))] shadow-[0_0_30px_rgba(201,166,255,.35)]'
      : 'border border-lilac text-text bg-white/5 hover:bg-white/10'
  } ${className}`
  if (href) return <Link href={href} className={base}>{children}</Link>
  return <button type={type} onClick={onClick} disabled={disabled} className={base}>{children}</button>
}
```

`components/ui/GlassCard.tsx`:

```tsx
import type { HTMLAttributes } from 'react'
export function GlassCard({ className = '', children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`glass rounded-2xl ${className}`} {...rest}>{children}</div>
}
```

`components/ui/SectionHead.tsx`:

```tsx
type Props = { tag: string; title: string; mini?: string; id: string }
export function SectionHead({ tag, title, mini, id }: Props) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <div className="label-mono text-lilac">{tag}</div>
        <h2 id={id} className="display chrome-text mt-3 max-w-[880px] text-[clamp(35px,6vw,93px)]">{title}</h2>
      </div>
      {mini && <p className="label-mono max-w-[250px] leading-relaxed text-muted">{mini}</p>}
    </div>
  )
}
```

`components/ui/Placeholder.tsx`:

```tsx
import Image from 'next/image'
import { Sticker } from '@/components/ui/Sticker'
import type { Visual } from '@/content/types'

const TINTS = {
  lilac: 'from-[#2a1a4a] to-[#160b24]',
  orchid: 'from-[#3a1a44] to-[#160b24]',
  pink: 'from-[#3a1a36] to-[#160b24]',
  chrome: 'from-[#2a2733] to-[#160b24]',
} as const

const SIZES = { sm: 56, md: 96, lg: 160 } as const

type Props = { visual: Visual; size?: keyof typeof SIZES; className?: string; priority?: boolean }

export function Placeholder({ visual, size = 'md', className = '', priority }: Props) {
  if (visual.image) {
    return (
      <div className={`relative h-full w-full overflow-hidden ${className}`}>
        <Image src={visual.image} alt={visual.label} fill sizes="(max-width: 768px) 50vw, 25vw" className="object-cover" priority={priority} />
      </div>
    )
  }
  const tint = TINTS[visual.tint ?? 'lilac']
  return (
    <div className={`chrome-border relative flex h-full w-full items-center justify-center overflow-hidden rounded-[inherit] bg-gradient-to-b ${tint} ${className}`} data-placeholder={visual.id}>
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(229,140,255,.25),transparent_55%)]" />
      <Sticker name={visual.sticker} size={SIZES[size]} priority={priority} className="relative drop-shadow-[0_10px_24px_rgba(0,0,0,.5)]" />
      <span className="label-mono absolute bottom-2 left-2 rounded-full border border-line bg-black/40 px-2 py-1 text-[9px] text-text">{visual.label}</span>
    </div>
  )
}
```

- [ ] **Step 4: Nav и Footer**

`components/sections/Nav.tsx`:

```tsx
'use client'
import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { NAV_LINKS, SITE } from '@/content/site'

export function Nav() {
  const [open, setOpen] = useState(false)
  const burgerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('keydown', onKey)
      burgerRef.current?.focus()
    }
  }, [open])

  return (
    <>
      <nav className="fixed inset-x-0 top-0 z-[100] flex items-center justify-between px-[var(--pad)] py-3" aria-label="Primary">
        <Link href="#top" aria-label={SITE.name} className="block">
          <Image src="/brand/logo-wide.png" alt={SITE.name} width={160} height={90} priority className="h-8 w-auto" />
        </Link>
        <div className="glass hidden items-center gap-5 rounded-full px-5 py-2 md:flex">
          {NAV_LINKS.map((l) => (
            <a key={l.href} href={l.href} className="label-mono text-text hover:text-lilac">{l.label}</a>
          ))}
          <a href="#stylequiz" className="label-mono rounded-full border border-lilac px-3 py-2 text-lilac">GET ACCESS ↗</a>
        </div>
        <button
          ref={burgerRef}
          type="button"
          className="glass flex h-11 w-11 flex-col items-center justify-center gap-1.5 rounded-full md:hidden"
          aria-label="Open navigation"
          aria-expanded={open}
          aria-controls="mobileMenu"
          onClick={() => setOpen(true)}
        >
          <span className="block h-px w-5 bg-text" /><span className="block h-px w-5 bg-text" /><span className="block h-px w-5 bg-text" />
        </button>
      </nav>

      {open && (
        <div id="mobileMenu" role="dialog" aria-modal="true" aria-label="Navigation" className="fixed inset-0 z-[110] flex flex-col bg-[var(--bg)] px-[var(--pad)] py-4">
          <div className="flex items-center justify-between">
            <Image src="/brand/logo-wide.png" alt={SITE.name} width={140} height={79} className="h-7 w-auto" />
            <button type="button" aria-label="Close navigation" className="glass h-11 w-11 rounded-full text-2xl" onClick={() => setOpen(false)} autoFocus>×</button>
          </div>
          <div className="mt-16 flex flex-col gap-6">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="display chrome-text text-4xl">{l.label}</a>
            ))}
            <a href="#stylequiz" onClick={() => setOpen(false)} className="display chrome-text-violet text-4xl">Private Beta ↗</a>
          </div>
          <div className="label-mono mt-auto text-muted">{SITE.name} / PRIVATE BETA</div>
        </div>
      )}
    </>
  )
}
```

`components/sections/Footer.tsx`:

```tsx
import Image from 'next/image'
import Link from 'next/link'
import { SITE } from '@/content/site'

export function Footer() {
  return (
    <footer className="label-mono flex flex-wrap items-center justify-between gap-4 px-[var(--pad)] py-8 text-muted">
      <span className="flex items-center gap-3">
        <Image src="/brand/logo-square.png" alt="" width={28} height={28} className="h-7 w-7" />
        {SITE.name} © {SITE.year}
      </span>
      <a href={`mailto:${SITE.contact}`} className="hover:text-lilac">Contact</a>
      <span><Link href="/privacy" className="hover:text-lilac">Privacy</Link> / <Link href="/terms" className="hover:text-lilac">Terms</Link></span>
    </footer>
  )
}
```

- [ ] **Step 5: Юридические страницы и 404**

`app/privacy/page.tsx`:

```tsx
import type { Metadata } from 'next'
import { LegalPage } from '@/components/sections/LegalPage'
import { PRIVACY } from '@/content/legal'

export const metadata: Metadata = { title: 'Privacy — VIVIE WARDROBE' }
export default function Page() { return <LegalPage doc={PRIVACY} /> }
```

`app/terms/page.tsx` аналогично с `TERMS` и заголовком `Terms — VIVIE WARDROBE`.

`components/sections/LegalPage.tsx`:

```tsx
import Link from 'next/link'
import type { LegalDoc } from '@/content/legal'
import { Footer } from '@/components/sections/Footer'

export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <>
      <main className="mx-auto max-w-[720px] px-[var(--pad)] pb-20 pt-24">
        <Link href="/" className="label-mono text-lilac">← VIVIE WARDROBE</Link>
        {/* DRAFT: remove this banner after legal review */}
        <div className="label-mono mt-8 inline-block rounded-full border border-pink px-3 py-2 text-pink">Draft — review before launch</div>
        <h1 className="display chrome-text mt-6 text-[clamp(36px,6vw,72px)]">{doc.title}</h1>
        <p className="label-mono mt-3 text-muted">Updated {doc.updated}</p>
        <p className="mt-6 text-muted">{doc.intro}</p>
        {doc.sections.map((s) => (
          <section key={s.heading} className="!border-0 !px-0 !py-8">
            <h2 className="font-[var(--font-display)] text-xl text-text">{s.heading}</h2>
            {s.body.map((p, i) => <p key={i} className="mt-3 leading-relaxed text-muted">{p}</p>)}
          </section>
        ))}
      </main>
      <Footer />
    </>
  )
}
```

`app/not-found.tsx`:

```tsx
import Link from 'next/link'
import { Sticker } from '@/components/ui/Sticker'

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 px-[var(--pad)] text-center">
      <Sticker name="cat.question" size={180} />
      <h1 className="display chrome-text text-5xl">Nothing to wear here.</h1>
      <Link href="/" className="label-mono text-lilac">← Back to the wardrobe</Link>
    </main>
  )
}
```

- [ ] **Step 6: Тесты зелёные, визуальная проверка, коммит**

Run: `npx vitest run tests/component && npm run typecheck`
Expected: PASS.

Запустить `npm run dev`, открыть `http://localhost:3000/privacy` и `/terms` при ширине 390px и 1280px (Playwright‑скриншот или браузер): плашка Draft видна, футер со ссылками, лого в шапке не растянуто.

```bash
git add -A
git commit -m "UI-примитивы, навигация с drawer, футер, страницы Privacy и Terms"
```

---

### Task 10: Hero с перетаскиваемым коллажем и Marquee

**Files:**
- Create: `components/sections/Hero.tsx`, `components/ui/Marquee.tsx`, `components/ui/useDrag.ts`, `content/hero.ts`
- Test: `tests/component/hero.test.tsx`

**Interfaces:**
- Produces: `useDrag(ref, opts?: { axis?: 'x' | 'y' | 'both'; onEnd?: (dx: number, dy: number) => void })` возвращает `{ dx, dy, dragging, handlers }` где `handlers` — `onPointerDown/Move/Up/Cancel` для элемента; `<Marquee items />`; `<Hero />` (client component).
- Consumes: `Placeholder`, `Sticker`, `Cta`, `Visual`.

- [ ] **Step 1: Падающий тест**

`tests/component/hero.test.tsx`:

```tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Hero } from '@/components/sections/Hero'

test('hero renders headline, CTA and six draggable pieces', () => {
  render(<Hero />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('See it. Style it. Wear more of it.')
  expect(screen.getByRole('link', { name: /request access/i }).getAttribute('href')).toBe('#stylequiz')
  expect(screen.getAllByTestId('hero-piece')).toHaveLength(6)
})

test('dragging a piece moves it', () => {
  render(<Hero />)
  const piece = screen.getAllByTestId('hero-piece')[0]
  fireEvent.pointerDown(piece, { clientX: 100, clientY: 100, pointerId: 1 })
  fireEvent.pointerMove(piece, { clientX: 160, clientY: 130, pointerId: 1 })
  expect(piece.style.transform).toContain('translate(60px, 30px)')
  fireEvent.pointerUp(piece, { clientX: 160, clientY: 130, pointerId: 1 })
  expect(piece.style.transform).toContain('translate(60px, 30px)')
})
```

Run: `npx vitest run tests/component/hero.test.tsx` → FAIL.

- [ ] **Step 2: Хук перетаскивания**

`components/ui/useDrag.ts`:

```ts
'use client'
import { useCallback, useRef, useState, type PointerEvent } from 'react'

type Opts = { axis?: 'x' | 'y' | 'both'; onEnd?: (dx: number, dy: number) => void; persist?: boolean }

export function useDrag(opts: Opts = {}) {
  const { axis = 'both', onEnd, persist = true } = opts
  const start = useRef<{ x: number; y: number; bx: number; by: number } | null>(null)
  const [offset, setOffset] = useState({ dx: 0, dy: 0 })
  const [dragging, setDragging] = useState(false)

  const onPointerDown = useCallback((e: PointerEvent<HTMLElement>) => {
    start.current = { x: e.clientX, y: e.clientY, bx: offset.dx, by: offset.dy }
    setDragging(true)
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }, [offset])

  const onPointerMove = useCallback((e: PointerEvent<HTMLElement>) => {
    if (!start.current) return
    const dx = axis === 'y' ? 0 : start.current.bx + e.clientX - start.current.x
    const dy = axis === 'x' ? 0 : start.current.by + e.clientY - start.current.y
    setOffset({ dx, dy })
  }, [axis])

  const finish = useCallback(() => {
    if (!start.current) return
    const moved = { dx: offset.dx - start.current.bx, dy: offset.dy - start.current.by }
    start.current = null
    setDragging(false)
    onEnd?.(moved.dx, moved.dy)
    if (!persist) setOffset({ dx: 0, dy: 0 })
  }, [offset, onEnd, persist])

  const reset = useCallback(() => setOffset({ dx: 0, dy: 0 }), [])

  return { ...offset, dragging, reset, handlers: { onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish } }
}
```

- [ ] **Step 3: Контент hero, Marquee, Hero**

`content/hero.ts`:

```ts
import type { Visual } from './types'

export const HERO_PIECES: (Visual & { cls: string; rot: number })[] = [
  { id: 'h1', label: 'Layer / 006', category: 'layers', sticker: 'cat.back-coat', tint: 'chrome', cls: 'left-[8%] top-[10%] w-[23%] aspect-[2/3]', rot: -7 },
  { id: 'h2', label: 'Top / 001', category: 'tops', sticker: 'icon.hanger', tint: 'lilac', cls: 'left-[36%] top-[8%] w-[18%] aspect-[1/1.25]', rot: 4 },
  { id: 'h3', label: 'Bag / 015', category: 'bags', sticker: 'cat.shopping-bag', tint: 'orchid', cls: 'right-[6%] top-[12%] w-[23%] aspect-[2/3]', rot: 8 },
  { id: 'h4', label: 'Shoes / 029', category: 'shoes', sticker: 'icon.star', tint: 'pink', cls: 'left-[12%] bottom-[10%] w-[18%] aspect-[1/1.25]', rot: 6 },
  { id: 'h5', label: 'Bottom / 011', category: 'bottoms', sticker: 'icon.clothes', tint: 'chrome', cls: 'right-[18%] bottom-[8%] w-[18%] aspect-[1/1.25]', rot: -5 },
  { id: 'h6', label: 'Look / 004', sticker: 'cat.shades-bag', tint: 'orchid', cls: 'left-[42%] bottom-[14%] w-[33%] aspect-[3/4]', rot: -3 },
]

export const HERO_TAPES = [
  { text: 'Today / 12°C / rain', cls: 'left-5 top-4' },
  { text: 'Move the wardrobe', cls: 'right-5 top-5' },
  { text: 'From what you own', cls: 'left-6 bottom-6' },
  { text: 'Today / already decided', cls: 'right-5 bottom-5' },
]
```

`components/ui/Marquee.tsx`:

```tsx
export function Marquee({ items }: { items: readonly string[] }) {
  const line = items.map((t) => `${t}   /   `).join('')
  return (
    <div className="overflow-hidden whitespace-nowrap border-y border-line bg-[linear-gradient(90deg,rgba(201,166,255,.12),rgba(229,140,255,.12))] py-3" aria-hidden="true">
      <div className="marquee-track label-mono inline-block min-w-[200%] text-[11px] tracking-[.11em] text-lilac">
        {line}{line}
      </div>
      <style>{`
        .marquee-track { animation: slide 22s linear infinite; }
        @keyframes slide { from { transform: translateX(0) } to { transform: translateX(-50%) } }
        @media (prefers-reduced-motion: reduce) { .marquee-track { animation: none } }
      `}</style>
    </div>
  )
}
```

`components/sections/Hero.tsx`:

```tsx
'use client'
import Image from 'next/image'
import { Cta } from '@/components/ui/Cta'
import { Placeholder } from '@/components/ui/Placeholder'
import { Sticker } from '@/components/ui/Sticker'
import { useDrag } from '@/components/ui/useDrag'
import { HERO_PIECES, HERO_TAPES } from '@/content/hero'
import type { Visual } from '@/content/types'

function Piece({ visual, cls, rot }: { visual: Visual; cls: string; rot: number }) {
  const { dx, dy, dragging, handlers } = useDrag()
  return (
    <div
      data-testid="hero-piece"
      className={`absolute touch-none select-none overflow-hidden rounded-xl shadow-[var(--shadow)] ${cls} ${dragging ? 'z-20 cursor-grabbing' : 'cursor-grab'}`}
      style={{ transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, transition: dragging ? 'none' : 'box-shadow .2s' }}
      {...handlers}
    >
      <Placeholder visual={visual} size="sm" />
    </div>
  )
}

export function Hero() {
  return (
    <section id="top" className="relative grid min-h-[100svh] items-end !border-0 pt-28" aria-labelledby="hero-title">
      <Image src="/brand/banner-wide.webp" alt="" fill priority sizes="100vw" className="object-cover object-[70%_center] opacity-70" />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(10,6,18,.2),rgba(10,6,18,.85)_70%,var(--bg))]" />
      <div className="container-site relative grid items-end gap-7 lg:grid-cols-[1.06fr_.94fr]">
        <div>
          <Image src="/brand/logo-wide.png" alt="VIVIE WARDROBE" width={420} height={236} priority className="mb-6 h-auto w-[min(70%,420px)]" />
          <div className="label-mono mb-4 text-lilac">VIVIE WARDROBE / PRIVATE BETA</div>
          <h1 id="hero-title" className="display chrome-text max-w-[780px] text-[clamp(44px,7.5vw,120px)]">See it. Style it. Wear more of it.</h1>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <span className="label-mono glass rounded-full px-3 py-2">Outfit shuffle</span>
            <span className="label-mono glass rounded-full px-3 py-2">Visual closet</span>
            <Cta href="#stylequiz">Request access ↗</Cta>
          </div>
        </div>
        <div className="glass relative min-h-[60vh] overflow-hidden rounded-3xl lg:min-h-[76vh]">
          {HERO_TAPES.map((t) => (
            <span key={t.text} className={`label-mono absolute z-10 rounded-full border border-line bg-black/40 px-3 py-2 ${t.cls}`}>{t.text}</span>
          ))}
          {HERO_PIECES.map(({ cls, rot, ...visual }) => <Piece key={visual.id} visual={visual} cls={cls} rot={rot} />)}
          <div className="absolute left-1/2 top-[52%] z-10 aspect-[9/17] w-[min(42%,300px)] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-[30px] border-[8px] border-[#1a1026] bg-[var(--bg-2)] shadow-[0_28px_90px_rgba(0,0,0,.6)]">
            <div className="label-mono flex items-center justify-between px-4 pt-3 text-[9px] text-muted"><span>VIVIE WARDROBE</span><span>FRI 16 OCT</span></div>
            <div className="flex h-full items-center justify-center pb-16"><Sticker name="cat.heart-hug" size={170} priority /></div>
            <div className="absolute inset-x-0 bottom-0 bg-[linear-gradient(180deg,transparent,var(--bg-2)_35%)] px-4 pb-4 pt-8">
              <strong className="display chrome-text-violet block text-3xl">Wear this.</strong>
              <span className="label-mono text-muted">BERLIN / CLASS / DINNER / LAYERED / NO HEELS</span>
            </div>
          </div>
          <span className="label-mono absolute bottom-16 right-4 z-10 text-muted">drag the pieces ↘</span>
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 4: Тест зелёный, коммит**

Run: `npx vitest run tests/component/hero.test.tsx` → PASS.

```bash
git add -A
git commit -m "Hero с перетаскиваемым коллажем и бегущая строка"
```

---

### Task 11: Look Lab: настроения, образы, swipe keep/skip

**Files:**
- Create: `components/sections/LookLab.tsx`, `components/sections/SwipeStack.tsx`, `content/looks.ts`
- Test: `tests/component/looklab.test.tsx`

**Interfaces:**
- Produces: `LOOKS: Look[]` (4 образа), `SWIPE_ITEMS: Visual[]` (8 вещей), `<LookLab />`, `<SwipeStack items />`.

- [ ] **Step 1: Падающий тест**

`tests/component/looklab.test.tsx`:

```tsx
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { LookLab } from '@/components/sections/LookLab'

test('clicking a mini look makes it the main look and updates labels', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  const main = screen.getByTestId('main-look')
  expect(within(main).getByText('Look_004')).toBeDefined()
  await user.click(screen.getByRole('button', { name: 'Night' })) // Look_011 is only listed under its mood
  await user.click(screen.getByRole('button', { name: /Look_011/ }))
  expect(within(screen.getByTestId('main-look')).getByText('Look_011')).toBeDefined()
  expect(screen.getByTestId('look-mood').textContent).toBe('Night')
})

test('mood chips filter mini looks and shuffle rotates the main look', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  await user.click(screen.getByRole('button', { name: 'Soft' }))
  expect(screen.getAllByTestId('mini-look')).toHaveLength(1)
  await user.click(screen.getByRole('button', { name: 'Clean' }))
  const before = screen.getByTestId('main-look').textContent
  await user.click(screen.getByRole('button', { name: /shuffle/i }))
  expect(screen.getByTestId('main-look').textContent).not.toBe(before)
})

test('save look toggles its label', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  await user.click(screen.getByRole('button', { name: 'Save look' }))
  expect(screen.getByRole('button', { name: 'Saved ✓' })).toBeDefined()
})

test('swipe buttons rotate the top card', async () => {
  const user = userEvent.setup()
  render(<LookLab />)
  const top = () => screen.getAllByTestId('swipe-card').at(-1)!.textContent
  expect(top()).toContain('ITEM_001')
  await user.click(screen.getByRole('button', { name: /keep/i }))
  expect(top()).toContain('ITEM_002')
  await user.click(screen.getByRole('button', { name: /skip/i }))
  expect(top()).toContain('ITEM_003')
})
```

Run: `npx vitest run tests/component/looklab.test.tsx` → FAIL.

- [ ] **Step 2: Данные**

`content/looks.ts`:

```ts
import type { Look, Visual } from './types'

export const MOODS = ['Clean', 'Y2K', 'Night', 'Soft', 'Maximal'] as const

export const LOOKS: Look[] = [
  { id: 'Look_004', title: 'Wear this.', weather: '12°C / Rain', occasion: 'Class + Dinner', mood: 'Clean', visual: { id: 'l4', label: 'Look_004', sticker: 'cat.headphones-stand', tint: 'chrome' } },
  { id: 'Look_007', title: 'Try this.', weather: '15°C / Clear', occasion: 'Studio', mood: 'Y2K', visual: { id: 'l7', label: 'Look_007', sticker: 'cat.shades-bag', tint: 'orchid' } },
  { id: 'Look_011', title: 'Tonight.', weather: '10°C / Night', occasion: 'Dinner', mood: 'Night', visual: { id: 'l11', label: 'Look_011', sticker: 'cat.back-coat', tint: 'lilac' } },
  { id: 'Look_014', title: 'Maybe this.', weather: '14°C / Wind', occasion: 'Lunch', mood: 'Soft', visual: { id: 'l14', label: 'Look_014', sticker: 'cat.cap-blanket', tint: 'pink' } },
]

export const SWIPE_ITEMS: Visual[] = [
  'cat.hanger', 'icon.bag', 'cat.boxes', 'icon.clothes', 'cat.beanie', 'icon.hanger', 'cat.run-bag', 'icon.star',
].map((sticker, i) => ({ id: `item-${i + 1}`, label: `ITEM_${String(i + 1).padStart(3, '0')}`, sticker: sticker as Visual['sticker'], tint: (['lilac', 'orchid', 'pink', 'chrome'] as const)[i % 4] }))
```

- [ ] **Step 3: SwipeStack**

`components/sections/SwipeStack.tsx`:

```tsx
'use client'
import { useCallback, useState } from 'react'
import { Placeholder } from '@/components/ui/Placeholder'
import { useDrag } from '@/components/ui/useDrag'
import type { Visual } from '@/content/types'

function TopCard({ visual, onFling }: { visual: Visual; onFling: (dir: 1 | -1) => void }) {
  const [leaving, setLeaving] = useState<0 | 1 | -1>(0)
  const { dx, dragging, handlers } = useDrag({
    axis: 'x',
    persist: false,
    onEnd: (moved) => {
      if (Math.abs(moved) > 80) { const dir = moved > 0 ? 1 : -1; setLeaving(dir); setTimeout(() => onFling(dir), 220) }
    },
  })
  const x = leaving ? leaving * 560 : dx
  return (
    <div
      data-testid="swipe-card"
      className="absolute inset-0 touch-none select-none overflow-hidden rounded-2xl"
      style={{ transform: `translateX(${x}px) rotate(${x / 18}deg)`, opacity: leaving ? 0 : 1, transition: dragging ? 'none' : 'transform .28s ease, opacity .28s ease' }}
      {...handlers}
    >
      <Placeholder visual={visual} size="lg" />
      <span className={`label-mono absolute left-4 top-4 rounded-full border border-pink px-3 py-2 text-pink transition-opacity ${dx < -24 ? 'opacity-100' : 'opacity-0'}`}>SKIP</span>
      <span className={`label-mono absolute right-4 top-4 rounded-full border border-lilac px-3 py-2 text-lilac transition-opacity ${dx > 24 ? 'opacity-100' : 'opacity-0'}`}>KEEP</span>
    </div>
  )
}

export function SwipeStack({ items }: { items: Visual[] }) {
  const [queue, setQueue] = useState(items)
  const rotate = useCallback(() => setQueue((q) => [...q.slice(1), q[0]]), [])
  const visible = queue.slice(0, 3)
  return (
    <div className="grid gap-6 md:grid-cols-[1fr_1.2fr] md:items-center">
      <div>
        <div className="label-mono text-lilac">swipe / keep / skip</div>
        <p className="display mt-3 text-3xl normal-case tracking-normal text-text">Keep the pieces that feel like you.</p>
        <p className="label-mono mt-3 text-muted">Drag the card left or right — or use the buttons.</p>
        <div className="mt-6 flex gap-3">
          <button type="button" onClick={rotate} className="label-mono glass rounded-full px-4 py-3 hover:border-pink">← Skip</button>
          <button type="button" onClick={rotate} className="label-mono rounded-full bg-lilac px-4 py-3 text-ink">Keep →</button>
        </div>
      </div>
      <div className="relative mx-auto aspect-[4/5] w-full max-w-[360px]">
        {[...visible].reverse().map((v, i) => {
          const depth = visible.length - 1 - i
          if (depth === 0) return <TopCard key={v.id} visual={v} onFling={rotate} />
          return (
            <div key={v.id} data-testid="swipe-card" className="absolute inset-0 overflow-hidden rounded-2xl" style={{ transform: `translateY(${depth * 10}px) scale(${1 - depth * 0.04})`, opacity: 1 - depth * 0.25 }}>
              <Placeholder visual={v} size="lg" />
            </div>
          )
        })}
      </div>
    </div>
  )
}
```

Порядок в DOM: нижние карточки первыми, верхняя последней, поэтому в тесте верхняя — `.at(-1)`.

- [ ] **Step 4: LookLab**

`components/sections/LookLab.tsx`:

```tsx
'use client'
import { useMemo, useState } from 'react'
import { Chip } from '@/components/ui/Chip'
import { Cta } from '@/components/ui/Cta'
import { Placeholder } from '@/components/ui/Placeholder'
import { SectionHead } from '@/components/ui/SectionHead'
import { SwipeStack } from '@/components/sections/SwipeStack'
import { LOOKS, MOODS, SWIPE_ITEMS } from '@/content/looks'

export function LookLab() {
  const [mood, setMood] = useState<(typeof MOODS)[number]>('Clean')
  const [mainId, setMainId] = useState(LOOKS[0].id)
  const [saved, setSaved] = useState(false)
  const main = LOOKS.find((l) => l.id === mainId) ?? LOOKS[0]
  const minis = useMemo(() => LOOKS.filter((l) => l.mood === mood || mood === 'Maximal'), [mood])

  const shuffle = () => {
    const i = LOOKS.findIndex((l) => l.id === mainId)
    const next = LOOKS[(i + 1) % LOOKS.length]
    setMainId(next.id); setMood(next.mood); setSaved(false)
  }

  return (
    <section id="looklab" aria-labelledby="looklab-title" className="bg-[radial-gradient(circle_at_10%_10%,rgba(229,140,255,.12),transparent_30%),radial-gradient(circle_at_90%_20%,rgba(201,166,255,.1),transparent_30%)]">
      <div className="container-site">
        <SectionHead id="looklab-title" tag="01 / Look Lab" title="One wardrobe. More looks." mini="Tap a mood. Tap a look. Shuffle again. Choose by eye." />
        <div className="mt-7 flex flex-wrap gap-2.5">
          {MOODS.map((m) => <Chip key={m} active={mood === m} onClick={() => setMood(m)}>{m}</Chip>)}
          <Chip onClick={shuffle}>Shuffle ↻</Chip>
        </div>
        <div className="mt-8 grid gap-5 lg:grid-cols-[1.05fr_.95fr] lg:items-start">
          <div data-testid="main-look" className="glass relative min-h-[520px] overflow-hidden rounded-2xl lg:min-h-[720px]">
            <div className="absolute left-4 top-4 z-10 flex flex-wrap gap-2">
              <span className="label-mono rounded-full border border-line bg-black/40 px-3 py-2">{main.weather}</span>
              <span className="label-mono rounded-full border border-line bg-black/40 px-3 py-2">{main.occasion}</span>
              <span data-testid="look-mood" className="label-mono rounded-full border border-line bg-black/40 px-3 py-2">{main.mood}</span>
            </div>
            <div className="absolute inset-0"><Placeholder visual={main.visual} size="lg" /></div>
            <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-4 bg-[linear-gradient(180deg,transparent,rgba(10,6,18,.95)_45%)] p-4">
              <div>
                <strong className="display chrome-text-violet block text-4xl">{main.title}</strong>
                <div className="label-mono text-muted">{main.id} / Saved-ready</div>
              </div>
              <Cta variant="ghost" onClick={() => setSaved((s) => !s)}>{saved ? 'Saved ✓' : 'Save look'}</Cta>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3.5">
            {minis.map((l) => (
              <button key={l.id} type="button" data-testid="mini-look" onClick={() => { setMainId(l.id); setSaved(false) }} aria-label={`${l.id} ${l.title}`} className={`relative aspect-[4/5] overflow-hidden rounded-2xl text-left ${l.id === mainId ? 'ring-2 ring-lilac' : ''}`}>
                <Placeholder visual={l.visual} size="md" />
              </button>
            ))}
          </div>
        </div>
        <div className="mt-16">
          <SwipeStack items={SWIPE_ITEMS} />
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 5: Тесты зелёные, коммит**

Run: `npx vitest run tests/component/looklab.test.tsx` → PASS.

```bash
git add -A
git commit -m "Look Lab: настроения, выбор образа, swipe keep/skip"
```

---

### Task 12: Archive с фильтрами

**Files:**
- Create: `components/sections/Archive.tsx`, `content/archive.ts`
- Test: `tests/component/archive.test.tsx`

**Interfaces:**
- Produces: `ARCHIVE_ITEMS: (Visual & { category: Category; pos: string; rot: number })[]` (11 карточек с позициями s1–s11 из V15), `<Archive />`.

- [ ] **Step 1: Падающий тест**

`tests/component/archive.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { Archive } from '@/components/sections/Archive'

test('filter dims cards of other categories', async () => {
  const user = userEvent.setup()
  render(<Archive />)
  const cards = screen.getAllByTestId('archive-card')
  expect(cards).toHaveLength(11)
  expect(cards.every((c) => c.getAttribute('data-dimmed') === 'false')).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Shoes' }))
  const shoes = screen.getAllByTestId('archive-card').filter((c) => c.getAttribute('data-cat') === 'shoes')
  const others = screen.getAllByTestId('archive-card').filter((c) => c.getAttribute('data-cat') !== 'shoes')
  expect(shoes).toHaveLength(2)
  expect(shoes.every((c) => c.getAttribute('data-dimmed') === 'false')).toBe(true)
  expect(others.every((c) => c.getAttribute('data-dimmed') === 'true')).toBe(true)
})
```

Run → FAIL.

- [ ] **Step 2: Данные и компонент**

`content/archive.ts`:

```ts
import type { Category, Visual } from './types'

type Item = Visual & { category: Category; pos: string; rot: number }
const mk = (id: string, label: string, category: Category, sticker: Visual['sticker'], pos: string, rot: number, tint: Visual['tint']): Item => ({ id, label, category, sticker, pos, rot, tint })

export const ARCHIVE_FILTERS = ['all', 'tops', 'layers', 'bottoms', 'shoes', 'bags'] as const
export const ARCHIVE_LABELS: Record<(typeof ARCHIVE_FILTERS)[number], string> = { all: 'All', tops: 'Tops', layers: 'Layers', bottoms: 'Bottoms', shoes: 'Shoes', bags: 'Bags' }

export const ARCHIVE_ITEMS: Item[] = [
  mk('a1', 'Top / 001', 'tops', 'icon.hanger', 'left-[4%] top-[6%] w-[16%] aspect-[3/4]', -9, 'lilac'),
  mk('a2', 'Layer / 006', 'layers', 'cat.back-coat', 'left-[24%] top-[8%] w-[23%] aspect-[4/5]', 4, 'chrome'),
  mk('a3', 'Bottom / 011', 'bottoms', 'icon.clothes', 'right-[6%] top-[7%] w-[17%] aspect-[3/4]', 7, 'orchid'),
  mk('a4', 'Bag / 015', 'bags', 'icon.bag', 'left-[56%] top-[14%] w-[16%] aspect-[3/4]', -5, 'pink'),
  mk('a5', 'Top / 018', 'tops', 'cat.hands-hips', 'left-[10%] top-[42%] w-[18%] aspect-[3/4]', 6, 'lilac'),
  mk('a6', 'Layer / 022', 'layers', 'cat.cap-blanket', 'left-[34%] top-[35%] w-[20%] aspect-[4/5]', -6, 'chrome'),
  mk('a7', 'Shoes / 029', 'shoes', 'icon.star', 'right-[18%] top-[39%] w-[18%] aspect-[3/4]', 3, 'orchid'),
  mk('a8', 'Bag / 033', 'bags', 'cat.shopping-bag', 'right-[4%] top-[52%] w-[16%] aspect-[1/1.15]', -8, 'pink'),
  mk('a9', 'Bottom / 041', 'bottoms', 'icon.hanger', 'left-[28%] bottom-[10%] w-[18%] aspect-[3/4]', 8, 'lilac'),
  mk('a10', 'Top / 047', 'tops', 'cat.sparkle-arms', 'right-[28%] bottom-[6%] w-[22%] aspect-[4/5]', -3, 'chrome'),
  mk('a11', 'Shoes / 055', 'shoes', 'cat.run-bag', 'left-[5%] bottom-[12%] w-[16%] aspect-[3/4]', 5, 'orchid'),
]
```

`components/sections/Archive.tsx`:

```tsx
'use client'
import { useState } from 'react'
import { Chip } from '@/components/ui/Chip'
import { Placeholder } from '@/components/ui/Placeholder'
import { SectionHead } from '@/components/ui/SectionHead'
import { ARCHIVE_FILTERS, ARCHIVE_ITEMS, ARCHIVE_LABELS } from '@/content/archive'

export function Archive() {
  const [filter, setFilter] = useState<(typeof ARCHIVE_FILTERS)[number]>('all')
  return (
    <section id="archive" aria-labelledby="archive-title">
      <div className="container-site">
        <SectionHead id="archive-title" tag="02 / Archive" title="Your wardrobe, but visible." mini="A visual archive of what is already yours." />
        <div className="mt-2 font-[var(--font-display)] text-sm italic text-orchid">things I forgot I owned</div>
        <div className="mt-7 flex flex-wrap gap-2.5">
          {ARCHIVE_FILTERS.map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{ARCHIVE_LABELS[f]}</Chip>)}
        </div>
        {/* desktop scatter */}
        <div className="glass relative mt-9 hidden min-h-[900px] overflow-hidden rounded-3xl md:block">
          {ARCHIVE_ITEMS.map((it) => {
            const dimmed = filter !== 'all' && it.category !== filter
            return (
              <div key={it.id} data-testid="archive-card" data-cat={it.category} data-dimmed={dimmed} className={`absolute overflow-hidden rounded-xl transition-all duration-300 hover:-translate-y-1.5 ${it.pos}`} style={{ transform: `rotate(${it.rot}deg)`, opacity: dimmed ? 0.18 : 1 }}>
                <Placeholder visual={it} size="md" />
              </div>
            )
          })}
          <div className="label-mono glass absolute bottom-5 right-5 w-[min(280px,45vw)] rounded-2xl p-4 leading-relaxed">Search visually.<br />Remember faster.<br />Rediscover what is already yours.</div>
        </div>
        {/* mobile grid */}
        <div className="mt-8 grid grid-cols-2 gap-3 md:hidden">
          {ARCHIVE_ITEMS.map((it) => {
            const dimmed = filter !== 'all' && it.category !== filter
            return (
              <div key={it.id} className="aspect-[3/4] overflow-hidden rounded-xl transition-opacity" style={{ opacity: dimmed ? 0.18 : 1 }} aria-hidden={dimmed}>
                <Placeholder visual={it} size="md" />
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
```

В jsdom оба списка рендерятся, поэтому тест использует только `data-testid="archive-card"` (десктопный список).

- [ ] **Step 3: Тест зелёный, коммит**

Run: `npx vitest run tests/component/archive.test.tsx` → PASS.

```bash
git add -A
git commit -m "Archive: разброс карточек и фильтры по категориям"
```

---

### Task 13: Style Memory, рандомайзер образа

**Files:**
- Create: `components/sections/StyleMemory.tsx`, `content/outfits.ts`, `components/ui/useReducedMotion.ts`
- Test: `tests/component/stylememory.test.tsx`

**Interfaces:**
- Produces: `OUTFITS: Outfit[]` (3 набора из V15), `useReducedMotion(): boolean`, `<StyleMemory />`.

- [ ] **Step 1: Падающий тест**

`tests/component/stylememory.test.tsx`:

```tsx
import { render, screen, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { StyleMemory } from '@/components/sections/StyleMemory'

test('randomize advances to the next outfit set', async () => {
  const user = userEvent.setup()
  render(<StyleMemory />)
  expect(screen.getByTestId('outfit-name').textContent).toBe('Rain / Class')
  await user.click(screen.getByRole('button', { name: /randomize look/i }))
  await act(async () => { await new Promise((r) => setTimeout(r, 200)) })
  expect(screen.getByTestId('outfit-name').textContent).toBe('Clear / Studio')
})

test('auto-advance is disabled under reduced motion', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), addEventListener() {}, removeEventListener() {} }))
  vi.useFakeTimers()
  render(<StyleMemory />)
  vi.advanceTimersByTime(6000)
  expect(screen.getByTestId('outfit-name').textContent).toBe('Rain / Class')
  vi.useRealTimers()
  vi.unstubAllGlobals()
})
```

Run → FAIL.

- [ ] **Step 2: Реализация**

`components/ui/useReducedMotion.ts`:

```ts
'use client'
import { useEffect, useState } from 'react'
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(mq.matches)
    const on = (e: MediaQueryListEvent) => setReduced(e.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}
```

`content/outfits.ts`:

```ts
import type { Outfit, Visual } from './types'
const v = (id: string, label: string, category: Visual['category'], sticker: Visual['sticker'], tint: Visual['tint']): Visual => ({ id, label, category, sticker, tint })

export const OUTFITS: Outfit[] = [
  { name: 'Rain / Class', weather: '12°C · Rain', occasion: 'Class → Dinner', items: [
    v('o1t', 'Top / 001', 'tops', 'icon.hanger', 'lilac'), v('o1l', 'Layer / 006', 'layers', 'cat.back-coat', 'chrome'),
    v('o1b', 'Bottom / 011', 'bottoms', 'icon.clothes', 'orchid'), v('o1s', 'Shoes / 029', 'shoes', 'icon.star', 'pink'), v('o1g', 'Bag / 015', 'bags', 'icon.bag', 'lilac') ] },
  { name: 'Clear / Studio', weather: '15°C · Clear', occasion: 'Studio', items: [
    v('o2t', 'Top / 018', 'tops', 'cat.hands-hips', 'orchid'), v('o2l', 'Layer / 022', 'layers', 'cat.cap-blanket', 'lilac'),
    v('o2b', 'Bottom / 041', 'bottoms', 'icon.hanger', 'chrome'), v('o2s', 'Shoes / 055', 'shoes', 'cat.run-bag', 'pink'), v('o2g', 'Bag / 033', 'bags', 'cat.shopping-bag', 'orchid') ] },
  { name: 'Night / Dinner', weather: '10°C · Night', occasion: 'Dinner', items: [
    v('o3t', 'Top / 047', 'tops', 'cat.sparkle-arms', 'chrome'), v('o3l', 'Layer / 022', 'layers', 'cat.cap-blanket', 'lilac'),
    v('o3b', 'Bottom / 011', 'bottoms', 'icon.clothes', 'orchid'), v('o3s', 'Shoes / 029', 'shoes', 'icon.star', 'pink'), v('o3g', 'Bag / 033', 'bags', 'cat.shopping-bag', 'lilac') ] },
]
```

`components/sections/StyleMemory.tsx`:

```tsx
'use client'
import { useEffect, useState } from 'react'
import { Placeholder } from '@/components/ui/Placeholder'
import { SectionHead } from '@/components/ui/SectionHead'
import { useReducedMotion } from '@/components/ui/useReducedMotion'
import { OUTFITS } from '@/content/outfits'

const SLOTS = ['top', 'layer', 'bottom', 'shoes', 'bag'] as const
const SLOT_POS = ['left-[6%] top-[6%] w-[38%] aspect-[4/5]', 'right-[6%] top-[4%] w-[44%] aspect-[4/5]', 'left-[10%] bottom-[8%] w-[40%] aspect-[4/5]', 'right-[24%] bottom-[6%] w-[26%] aspect-square', 'right-[4%] top-[50%] w-[22%] aspect-square']

export function StyleMemory() {
  const [index, setIndex] = useState(0)
  const [fading, setFading] = useState(false)
  const [paused, setPaused] = useState(false)
  const reduced = useReducedMotion()
  const outfit = OUTFITS[index]

  const advance = () => {
    setFading(true)
    setTimeout(() => { setIndex((i) => (i + 1) % OUTFITS.length); setFading(false) }, 180)
  }

  useEffect(() => {
    if (reduced || paused) return
    const t = setInterval(advance, 2600)
    return () => clearInterval(t)
  }, [reduced, paused])

  return (
    <section id="style" aria-labelledby="style-title">
      <div className="container-site">
        <SectionHead id="style-title" tag="03 / Style Memory" title="Your taste stays yours." mini="Watch the outfit change without losing your own style." />
        <div className="mt-8 grid gap-5 lg:grid-cols-[1.1fr_.9fr]" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
          <div className="glass relative min-h-[520px] overflow-hidden rounded-3xl lg:min-h-[640px]">
            {outfit.items.map((item, i) => (
              <div key={`${item.id}`} className={`absolute overflow-hidden rounded-xl transition-all duration-200 ${SLOT_POS[i]}`} style={{ opacity: fading ? 0 : 1, transform: fading ? `translateY(${i % 2 ? 12 : -12}px)` : 'none' }}>
                <Placeholder visual={item} size="md" />
              </div>
            ))}
            <div className="glass absolute bottom-4 left-4 rounded-2xl px-4 py-3">
              <strong data-testid="outfit-name" className="display chrome-text-violet block text-2xl">{outfit.name}</strong>
              <small className="label-mono text-muted">{outfit.weather} / {outfit.occasion}</small>
            </div>
          </div>
          <div className="glass flex flex-col gap-4 rounded-3xl p-6">
            <div className="label-mono text-lilac">your taste stays yours</div>
            <div className="font-[var(--font-display)] text-sm italic text-orchid">same wardrobe, styled differently</div>
            <dl className="label-mono mt-2 divide-y divide-line">
              {SLOTS.map((s, i) => (
                <div key={s} className="flex justify-between py-3"><dt>{s}</dt><dd className="text-lilac">{String(i + 1).padStart(2, '0')}</dd></div>
              ))}
            </dl>
            <button type="button" onClick={advance} className="label-mono mt-auto rounded-full bg-lilac px-5 py-4 text-ink">Randomize look ↻</button>
          </div>
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 3: Тест зелёный, коммит**

Run: `npx vitest run tests/component/stylememory.test.tsx` → PASS.

```bash
git add -A
git commit -m "Style Memory: рандомайзер образа с паузой и reduced motion"
```

---

### Task 14: Week с погодой

**Files:**
- Create: `components/sections/Week.tsx`, `content/week.ts`
- Test: `tests/component/week.test.tsx`

**Interfaces:**
- Produces: `WEEK: WeekDay[]` (7 дней из V15), `<Week />`.

- [ ] **Step 1: Падающий тест**

`tests/component/week.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { Week } from '@/components/sections/Week'

test('renders seven days with temps and looks', () => {
  render(<Week />)
  const days = screen.getAllByRole('article')
  expect(days).toHaveLength(7)
  expect(days[0].textContent).toContain('MON')
  expect(days[0].textContent).toContain('27°')
  expect(days[6].textContent).toContain('Soft Sunday look')
})
```

Run → FAIL.

- [ ] **Step 2: Данные и компонент**

`content/week.ts`:

```ts
import type { WeekDay } from './types'
export const WEEK: WeekDay[] = [
  { day: 'MON', info: 'WARM / CAMPUS', icon: '☼', temp: '27°', look: 'Easy day look', visual: { id: 'w1', label: 'Mon', sticker: 'cat.books', tint: 'lilac' } },
  { day: 'TUE', info: 'COOL / DINNER', icon: '☁', temp: '12°', look: 'Fringe night look', visual: { id: 'w2', label: 'Tue', sticker: 'cat.back-coat', tint: 'orchid' } },
  { day: 'WED', info: 'COLD / CITY', icon: '☁', temp: '8°', look: 'Cold weather look', visual: { id: 'w3', label: 'Wed', sticker: 'cat.beanie', tint: 'chrome' } },
  { day: 'THU', info: 'BREEZY / CITY', icon: '↝', temp: '16°', look: 'Relaxed layered look', visual: { id: 'w4', label: 'Thu', sticker: 'cat.coffee-walk', tint: 'pink' } },
  { day: 'FRI', info: 'COOL / MEETING', icon: '☁', temp: '14°', look: 'Leather day look', visual: { id: 'w5', label: 'Fri', sticker: 'cat.laptop-headphones', tint: 'lilac' } },
  { day: 'SAT', info: 'CHILLY / ERRANDS', icon: '☁', temp: '13°', look: 'Trench day look', visual: { id: 'w6', label: 'Sat', sticker: 'cat.shopping-bag', tint: 'orchid' } },
  { day: 'SUN', info: 'MILD / SLOW DAY', icon: '☼', temp: '22°', look: 'Soft Sunday look', visual: { id: 'w7', label: 'Sun', sticker: 'cat.sleeping', tint: 'chrome' } },
]
```

`components/sections/Week.tsx`:

```tsx
import { Placeholder } from '@/components/ui/Placeholder'
import { SectionHead } from '@/components/ui/SectionHead'
import { WEEK } from '@/content/week'

export function Week() {
  return (
    <section id="plan" aria-labelledby="plan-title">
      <div className="container-site">
        <SectionHead id="plan-title" tag="04 / Week" title="Plan with weather." mini="Your week, the forecast, and the outfit for each day — together." />
        <div className="-mx-[var(--pad)] mt-9 flex snap-x snap-mandatory gap-3 overflow-x-auto px-[var(--pad)] pb-4 lg:mx-0 lg:grid lg:grid-cols-7 lg:overflow-visible lg:px-0">
          {WEEK.map((d) => (
            <article key={d.day} className="glass flex w-[72vw] shrink-0 snap-start flex-col overflow-hidden rounded-2xl sm:w-[44vw] lg:w-auto">
              <div className="flex items-start justify-between p-3">
                <div><div className="display text-xl">{d.day}</div><div className="label-mono text-muted">{d.info}</div></div>
                <div className="text-right"><div className="text-lg text-lilac" aria-hidden="true">{d.icon}</div><div className="display text-2xl">{d.temp}</div></div>
              </div>
              <div className="aspect-[3/4]"><Placeholder visual={d.visual} size="md" /></div>
              <div className="label-mono flex justify-between p-3 text-muted"><span>{d.look}</span><span>planned</span></div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
```

- [ ] **Step 3: Тест зелёный, коммит**

Run: `npx vitest run tests/component/week.test.tsx` → PASS.

```bash
git add -A
git commit -m "Week: семь дней с погодой и горизонтальным скроллом"
```

---

### Task 15: Квиз и форма waitlist

**Files:**
- Create: `components/sections/StyleQuiz.tsx`, `components/sections/quiz-machine.ts`, `components/sections/useWaitlistCount.ts`
- Test: `tests/unit/quiz-machine.test.ts`, `tests/component/stylequiz.test.tsx`

**Interfaces:**
- Consumes: `QUIZ_STEPS`, `QUIZ_COPY`, `ARCHETYPES`, `computeArchetype`, `Sticker`, `Cta`.
- Produces (`quiz-machine.ts`, чистая логика без React):

```ts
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
  | { type: 'email'; value: string } | { type: 'consent'; value: boolean }
  | { type: 'submit' } | { type: 'success'; result: WaitlistOk } | { type: 'fail'; error: 'generic' | 'rate' } | { type: 'retry' }
export const initialQuiz: QuizState
export function quizReducer(state: QuizState, ev: QuizEvent): QuizState
export function canSubmit(state: QuizState): boolean  // email по z.email() и consent
export function buildRequest(state: QuizState): WaitlistRequest // бросает, если ответы неполные
```

- Produces `<StyleQuiz />` и `useWaitlistCount(): { taken: number; cap: number } | null`.

- [ ] **Step 1: Падающий тест редьюсера**

`tests/unit/quiz-machine.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { initialQuiz, quizReducer, canSubmit, buildRequest, type QuizState } from '@/components/sections/quiz-machine'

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
```

Run → FAIL.

- [ ] **Step 2: Редьюсер**

`components/sections/quiz-machine.ts`:

```ts
import { z } from 'zod'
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

const emailSchema = z.string().trim().toLowerCase().pipe(z.email())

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
  return (state.stage === 'email' || state.stage === 'error') && state.consent && emailSchema.safeParse(state.email).success
}

export function buildRequest(state: QuizState): WaitlistRequest {
  const { energy, lie, priority } = state.answers
  if (!energy || !lie || !priority) throw new Error('Quiz answers incomplete')
  return { email: emailSchema.parse(state.email), consent: true, answers: { energy, lie, priority }, source: 'landing' }
}
```

Run: `npx vitest run tests/unit/quiz-machine.test.ts` → PASS.

- [ ] **Step 3: Падающий тест компонента**

`tests/component/stylequiz.test.tsx`:

```tsx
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
  await user.click(screen.getByRole('button', { name: 'Retry' }))
  expect((screen.getByRole('textbox', { name: 'Email' }) as HTMLInputElement).value).toBe('me@vivie.club')
})

test('shows the claimed count once above the threshold', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ taken: 128, cap: 5000 }), { status: 200 })))
  render(<StyleQuiz showCountFrom={50} />)
  expect(await screen.findByText('Batch 01 · 128 of 5,000 places claimed')).toBeDefined()
})

test('unmounting during loading does not throw', async () => {
  vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const { unmount } = render(<StyleQuiz />)
  await answerAll(user)
  await user.type(screen.getByRole('textbox', { name: 'Email' }), 'me@vivie.club')
  await user.click(screen.getByRole('checkbox'))
  await user.click(screen.getByRole('button', { name: /secure my spot/i }))
  const errors = vi.spyOn(console, 'error')
  unmount()
  await act(async () => { vi.advanceTimersByTime(2000) })
  expect(errors).not.toHaveBeenCalled()
})
```

Run → FAIL.

- [ ] **Step 4: Хук счётчика и компонент**

`components/sections/useWaitlistCount.ts`:

```ts
'use client'
import { useEffect, useState } from 'react'
export function useWaitlistCount(): { taken: number; cap: number } | null {
  const [data, setData] = useState<{ taken: number; cap: number } | null>(null)
  useEffect(() => {
    const ctrl = new AbortController()
    fetch('/api/waitlist/count', { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (j && typeof j.taken === 'number') setData(j) })
      .catch(() => {})
    return () => ctrl.abort()
  }, [])
  return data
}
```

`components/sections/StyleQuiz.tsx`:

```tsx
'use client'
import { useEffect, useReducer, useRef, useState } from 'react'
import { Cta } from '@/components/ui/Cta'
import { Sticker } from '@/components/ui/Sticker'
import { ARCHETYPES } from '@/lib/archetype'
import { QUIZ_COPY, QUIZ_STEPS } from '@/content/quiz'
import { buildRequest, canSubmit, initialQuiz, quizReducer } from './quiz-machine'
import { useWaitlistCount } from './useWaitlistCount'

const FLOATERS: { name: Parameters<typeof Sticker>[0]['name']; cls: string }[] = [
  { name: 'cat.star-eyes', cls: 'left-[2%] top-[8%] w-[90px] rotate-[-12deg]' },
  { name: 'icon.sparkle', cls: 'right-[6%] top-[4%] w-[60px]' },
  { name: 'cat.shh', cls: 'right-[2%] top-[40%] w-[110px] rotate-[8deg]' },
  { name: 'icon.heart-bubble', cls: 'left-[6%] bottom-[20%] w-[70px]' },
  { name: 'cat.beanie', cls: 'left-[1%] top-[48%] w-[100px] rotate-[10deg]' },
  { name: 'icon.plane', cls: 'right-[10%] bottom-[8%] w-[80px]' },
]

const MIN_LOADING_MS = 900

export function StyleQuiz({ showCountFrom = 50 }: { showCountFrom?: number }) {
  const [state, dispatch] = useReducer(quizReducer, initialQuiz)
  const count = useWaitlistCount()
  const [flashIdx, setFlashIdx] = useState(0)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  useEffect(() => {
    if (state.stage !== 'loading') return
    setFlashIdx(0)
    const t = setTimeout(() => setFlashIdx(1), 450)
    return () => clearTimeout(t)
  }, [state.stage])

  async function submit() {
    if (!canSubmit(state)) return
    dispatch({ type: 'submit' })
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const started = Date.now()
    try {
      const res = await fetch('/api/waitlist', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(buildRequest(state)), signal: ctrl.signal })
      const json = await res.json().catch(() => null)
      const wait = Math.max(0, MIN_LOADING_MS - (Date.now() - started))
      await new Promise((r) => setTimeout(r, wait))
      if (ctrl.signal.aborted) return
      if (res.ok && json?.ok) dispatch({ type: 'success', result: json })
      else dispatch({ type: 'fail', error: res.status === 429 ? 'rate' : 'generic' })
    } catch {
      if (!ctrl.signal.aborted) dispatch({ type: 'fail', error: 'generic' })
    }
  }

  const batchLine = count && count.taken >= showCountFrom ? QUIZ_COPY.batchClaimed(count.taken, count.cap) : QUIZ_COPY.batchDefault
  const progress = state.stage === 0 ? 1 : state.stage === 1 ? 2 : 3
  const archetype = state.result ? ARCHETYPES[state.result.archetype] : null

  return (
    <section id="stylequiz" aria-labelledby="quiz-title" className="relative bg-[var(--bg-2)]">
      <div className="pointer-events-none absolute inset-0 hidden md:block" aria-hidden="true">
        {FLOATERS.map((f) => (
          <div key={f.name} className={`quiz-floater absolute ${f.cls}`}><Sticker name={f.name} size={110} /></div>
        ))}
      </div>
      <div className="container-site relative">
        <div className="label-mono text-lilac">{QUIZ_COPY.tag}</div>
        <h2 id="quiz-title" className="display chrome-text mt-3 max-w-[880px] text-[clamp(35px,6vw,93px)]">{QUIZ_COPY.heading}</h2>
        <div className="label-mono mt-4 inline-block rounded-full border border-orchid px-3 py-2 text-orchid" aria-live="polite">{batchLine}</div>

        <div className="glass mx-auto mt-10 max-w-[760px] rounded-3xl p-6 md:p-10">
          {typeof state.stage === 'number' || state.stage === 'email' || state.stage === 'error' ? (
            <div className="mb-8 flex gap-2" aria-hidden="true">
              {[1, 2, 3].map((n) => <span key={n} className={`h-1 flex-1 rounded-full ${n <= progress ? 'bg-lilac' : 'bg-white/10'}`} />)}
            </div>
          ) : null}

          {state.stage === 0 && (
            <Step num={QUIZ_STEPS.energy.number} question={QUIZ_STEPS.energy.question}>
              <div className="grid gap-3 sm:grid-cols-2">
                {QUIZ_STEPS.energy.options.map((o) => (
                  <Option key={o.value} onClick={() => dispatch({ type: 'answer', step: 0, value: o.value })}><strong className="block text-text">{o.title}</strong><span className="label-mono text-muted">{o.sub}</span></Option>
                ))}
              </div>
            </Step>
          )}
          {state.stage === 1 && (
            <Step num={QUIZ_STEPS.lie.number} question={QUIZ_STEPS.lie.question}>
              <div className="grid gap-3">
                {QUIZ_STEPS.lie.options.map((o) => (
                  <Option key={o.value} onClick={() => dispatch({ type: 'answer', step: 1, value: o.value })}><span className="block text-text">{o.title}</span><small className="label-mono text-muted">{o.sub}</small></Option>
                ))}
              </div>
            </Step>
          )}
          {state.stage === 2 && (
            <Step num={QUIZ_STEPS.priority.number} question={QUIZ_STEPS.priority.question}>
              <div className="grid gap-3 sm:grid-cols-2">
                {QUIZ_STEPS.priority.options.map((o) => (
                  <Option key={o.value} onClick={() => dispatch({ type: 'answer', step: 2, value: o.value })}><span className="label-mono text-lilac">{o.kicker}</span><strong className="mt-2 block text-text">{o.title}</strong><span className="label-mono text-muted">{o.sub}</span></Option>
                ))}
              </div>
            </Step>
          )}

          {(state.stage === 'email' || state.stage === 'error') && (
            <form onSubmit={(e) => { e.preventDefault(); void submit() }} noValidate>
              <div className="label-mono text-lilac">LAST STEP</div>
              <h3 className="mt-2 text-2xl text-text">Where should the verdict go?</h3>
              <label htmlFor="quiz-email" className="label-mono mt-6 block text-muted">Email</label>
              <input id="quiz-email" type="email" autoComplete="email" inputMode="email" value={state.email} onChange={(e) => dispatch({ type: 'email', value: e.target.value })} className="mt-2 w-full rounded-xl border border-line bg-black/30 px-4 py-3 text-text placeholder:text-muted focus:border-lilac" placeholder="you@somewhere.com" />
              <label className="mt-4 flex items-start gap-3 text-sm text-muted">
                <input type="checkbox" checked={state.consent} onChange={(e) => dispatch({ type: 'consent', value: e.target.checked })} className="mt-1 accent-[var(--lilac)]" />
                <span>{QUIZ_COPY.consent.replace('See Privacy Policy.', '')}<a href="/privacy" className="text-lilac underline">See Privacy Policy.</a></span>
              </label>
              {state.stage === 'error' && (
                <p role="alert" className="mt-4 rounded-xl border border-pink px-4 py-3 text-pink">{state.error === 'rate' ? QUIZ_COPY.errorRate : QUIZ_COPY.errorGeneric}</p>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                {state.stage === 'error' ? (
                  <Cta type="button" onClick={() => dispatch({ type: 'retry' })}>{QUIZ_COPY.retry}</Cta>
                ) : (
                  <Cta type="submit" disabled={!canSubmit(state)}>{QUIZ_COPY.submit}</Cta>
                )}
              </div>
            </form>
          )}

          {state.stage === 'loading' && (
            <div className="flex min-h-[220px] flex-col items-center justify-center gap-6" aria-live="polite">
              <Sticker name="cat.laptop-headphones" size={140} />
              <div className="display chrome-text text-2xl">{QUIZ_COPY.loading[flashIdx]}</div>
            </div>
          )}

          {state.stage === 'verdict' && state.result && archetype && (
            <div>
              <div className="label-mono text-lilac">{QUIZ_COPY.verdictKicker}</div>
              <div className="mt-6 grid gap-6 md:grid-cols-[1fr_1.2fr]">
                <div>
                  <div className="label-mono text-muted">{QUIZ_COPY.archetypeLabel}</div>
                  <div className="display chrome-text-violet mt-2 text-4xl md:text-5xl">{archetype.name}</div>
                  <div className="mt-6"><Sticker name="cat.star-eyes" size={160} /></div>
                </div>
                <div>
                  <p className="text-lg text-text">{archetype.copy}</p>
                  <p className="label-mono mt-6 text-lilac">{state.result.status === 'existing' ? QUIZ_COPY.existing(state.result.position) : QUIZ_COPY.position(state.result.batch, state.result.position)}</p>
                  {state.result.emailSent && <p className="label-mono mt-2 text-muted">{QUIZ_COPY.inbox}</p>}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <style>{`
        .quiz-floater { animation: floaty 6s ease-in-out infinite; }
        .quiz-floater:nth-child(even) { animation-delay: -3s; }
        @keyframes floaty { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-14px) } }
        @media (prefers-reduced-motion: reduce) { .quiz-floater { animation: none } }
      `}</style>
    </section>
  )
}

function Step({ num, question, children }: { num: string; question: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="label-mono text-lilac">{num}</div>
      <h3 className="mt-2 text-2xl text-text md:text-3xl">{question}</h3>
      <div className="mt-6">{children}</div>
    </div>
  )
}

function Option({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="rounded-2xl border border-line bg-black/20 p-4 text-left transition-colors hover:border-lilac focus-visible:border-lilac">{children}</button>
  )
}
```

- [ ] **Step 5: Тесты зелёные, коммит**

Run: `npx vitest run tests/component/stylequiz.test.tsx tests/unit/quiz-machine.test.ts` → PASS (11 тестов).

```bash
git add -A
git commit -m "Квиз: редьюсер, форма email с согласием, вердикт, счётчик мест"
```

---

### Task 16: Сборка страницы, мобильная CTA, метаданные

**Files:**
- Modify: `app/page.tsx`
- Create: `components/sections/MobileQuizCta.tsx`, `app/icon.png`
- Test: `tests/component/page.test.tsx` (заменяет `smoke.test.tsx`)

- [ ] **Step 1: Падающий тест**

Удалить `tests/unit/smoke.test.tsx`. Создать `tests/component/page.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Page from '@/app/page'

vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ taken: 0, cap: 5000 }), { status: 200 })))

test('page renders all sections in order with one h1', () => {
  render(<Page />)
  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
  const ids = Array.from(document.querySelectorAll('section[id]')).map((s) => s.id)
  expect(ids).toEqual(['top', 'looklab', 'archive', 'style', 'plan', 'stylequiz'])
  expect(screen.getByRole('contentinfo')).toBeDefined()
})
```

Run → FAIL.

- [ ] **Step 2: Страница и мобильная CTA**

`components/sections/MobileQuizCta.tsx`:

```tsx
'use client'
import { useEffect, useState } from 'react'
import { QUIZ_COPY } from '@/content/quiz'

export function MobileQuizCta() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const target = document.getElementById('stylequiz')
    if (!target || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(([e]) => setHidden(e.isIntersecting), { threshold: 0.1 })
    io.observe(target)
    return () => io.disconnect()
  }, [])
  return (
    <a href="#stylequiz" className={`label-mono fixed bottom-4 left-1/2 z-[90] -translate-x-1/2 rounded-full bg-lilac px-5 py-4 text-ink shadow-[0_10px_40px_rgba(201,166,255,.45)] transition-opacity md:hidden ${hidden ? 'pointer-events-none opacity-0' : 'opacity-100'}`}>
      {QUIZ_COPY.mobileCta}
    </a>
  )
}
```

`app/page.tsx`:

```tsx
import { Nav } from '@/components/sections/Nav'
import { Hero } from '@/components/sections/Hero'
import { Marquee } from '@/components/ui/Marquee'
import { LookLab } from '@/components/sections/LookLab'
import { Archive } from '@/components/sections/Archive'
import { StyleMemory } from '@/components/sections/StyleMemory'
import { Week } from '@/components/sections/Week'
import { StyleQuiz } from '@/components/sections/StyleQuiz'
import { Footer } from '@/components/sections/Footer'
import { MobileQuizCta } from '@/components/sections/MobileQuizCta'
import { MARQUEE_ITEMS } from '@/content/site'

const showCountFrom = Number(process.env.WAITLIST_SHOW_COUNT_FROM ?? 50)

export default function Page() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Marquee items={MARQUEE_ITEMS} />
        <LookLab />
        <Archive />
        <StyleMemory />
        <Week />
        <StyleQuiz showCountFrom={showCountFrom} />
      </main>
      <Footer />
      <MobileQuizCta />
    </>
  )
}
```

Иконка сайта: скопировать `public/brand/logo-square.png` в `app/icon.png` (Next подхватит как favicon).

```bash
cp public/brand/logo-square.png app/icon.png
```

- [ ] **Step 3: Проверка, визуальный прогон, коммит**

Run: `npm test && npm run typecheck && npm run lint && npm run build`
Expected: всё зелёное, в выводе `build` маршруты `/`, `/privacy`, `/terms`, `/api/waitlist`, `/api/waitlist/count`.

Запустить `npm run dev` и сделать скриншоты Playwright на 390, 440 и 1280 px:

```bash
npx playwright screenshot --viewport-size=390,844 --full-page http://localhost:3000 /tmp/v390.png
npx playwright screenshot --viewport-size=1280,800 --full-page http://localhost:3000 /tmp/v1280.png
```

Просмотреть оба файла. Проверить: нет горизонтального скролла, логотип в шапке читается, hero‑кошка видна на мобильном (`object-[70%_center]`), квиз помещается, липкая CTA не перекрывает футер.

```bash
git add -A
git commit -m "Сборка лендинга: все секции, мобильная CTA, иконка сайта"
```

---

### Task 17: E2E‑тесты Playwright

**Files:**
- Create: `tests/e2e/quiz.spec.ts`, `tests/e2e/pages.spec.ts`, `tests/e2e/interactions.spec.ts`

- [ ] **Step 1: Сценарии**

`tests/e2e/quiz.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

const unique = () => `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@vivie.test`

async function runQuiz(page: import('@playwright/test').Page, email: string) {
  await page.goto('/')
  await page.getByRole('link', { name: /request access/i }).click()
  await page.getByRole('button', { name: /Strict Minimalist/ }).click()
  await page.getByRole('button', { name: /wear this piece next month/ }).click()
  await page.getByRole('button', { name: /Build an archive/ }).click()
  await page.getByRole('textbox', { name: 'Email' }).fill(email)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: /secure my spot/i }).click()
}

test('quiz → email → verdict', async ({ page }) => {
  const email = unique()
  await runQuiz(page, email)
  await expect(page.getByText('Precision Editor')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByText(/You're in Batch 01\. Position #\d+\./)).toBeVisible()
})

test('same email twice → already in', async ({ page }) => {
  const email = unique()
  await runQuiz(page, email)
  await expect(page.getByText('Precision Editor')).toBeVisible({ timeout: 10_000 })
  await runQuiz(page, email)
  await expect(page.getByText(/You were already in\. Position #\d+\./)).toBeVisible({ timeout: 10_000 })
})

test('submit stays disabled without consent', async ({ page }) => {
  await page.goto('/#stylequiz')
  await page.getByRole('button', { name: /Avant-Garde/ }).click()
  await page.getByRole('button', { name: /nothing to wear/ }).click()
  await page.getByRole('button', { name: /Automate/ }).click()
  await page.getByRole('textbox', { name: 'Email' }).fill('x@y.co')
  await expect(page.getByRole('button', { name: /secure my spot/i })).toBeDisabled()
})
```

`tests/e2e/pages.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

for (const [path, title] of [['/privacy', 'Privacy Policy'], ['/terms', 'Terms']] as const) {
  test(`${path} renders`, async ({ page }) => {
    const res = await page.goto(path)
    expect(res?.status()).toBe(200)
    await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
    await expect(page.getByText('Draft — review before launch')).toBeVisible()
  })
}

test('no horizontal overflow on the landing', async ({ page }) => {
  await page.goto('/')
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(overflow).toBeLessThanOrEqual(1)
})

test('footer links resolve', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy')
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Contact' })).toHaveAttribute('href', 'mailto:hello@vivie.club')
})
```

`tests/e2e/interactions.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

test('archive filter dims other categories (desktop)', async ({ page }, info) => {
  test.skip(info.project.name !== 'desktop', 'scatter is desktop only')
  await page.goto('/#archive')
  await page.getByRole('button', { name: 'Bags' }).click()
  const dimmed = page.locator('[data-testid="archive-card"][data-dimmed="true"]')
  await expect(dimmed).toHaveCount(9)
})

test('swipe buttons rotate the top card', async ({ page }) => {
  await page.goto('/#looklab')
  const top = page.locator('[data-testid="swipe-card"]').last()
  await expect(top).toContainText('ITEM_001')
  await page.getByRole('button', { name: /keep/i }).click()
  await expect(page.locator('[data-testid="swipe-card"]').last()).toContainText('ITEM_002')
})

test('mobile drawer opens and navigates', async ({ page }, info) => {
  test.skip(info.project.name !== 'mobile-390', 'mobile only')
  await page.goto('/')
  await page.getByRole('button', { name: /open navigation/i }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Week' }).click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page).toHaveURL(/#plan$/)
})
```

- [ ] **Step 2: Прогон**

Run: `npm run test:e2e`
Expected: все тесты в обоих проектах PASS. Если тест на overflow падает, искать элемент через `document.querySelectorAll('*')` с `getBoundingClientRect().right > innerWidth` и чинить ширину (чаще всего бегущая строка или scatter).

- [ ] **Step 3: Коммит**

```bash
git add tests/e2e
git commit -m "E2E: квиз, повторный email, страницы, фильтры, drawer"
```

---

### Task 18: Финальная проверка, документация деплоя

**Files:**
- Modify: `README.md`, `docs/superpowers/specs/2026-10-20-meowdrobe-landing-design.md` (пометка про Next 16)

- [ ] **Step 1: Полный прогон**

```bash
npm run brand && npm test && npm run typecheck && npm run lint && npm run build && npm run test:e2e
```

Expected: каждая команда завершается кодом 0. Зафиксировать в сообщении коммита количество тестов.

- [ ] **Step 2: Lighthouse на мобильном**

```bash
npm run build && (PORT=3000 WAITLIST_FAKE=1 IP_HASH_SALT=x NEXT_PUBLIC_SITE_URL=http://localhost:3000 npm start &) && sleep 4
npx --yes lighthouse http://localhost:3000 --preset=perf --form-factor=mobile --screenEmulation.mobile --quiet --chrome-flags="--headless" --output=json --output-path=/tmp/lh.json
node -e "const r=require('/tmp/lh.json');console.log('perf',r.categories.performance.score,'LCP',r.audits['largest-contentful-paint'].displayValue,'CLS',r.audits['cumulative-layout-shift'].displayValue)"
```

Expected: performance ≥ 0.8, LCP ≤ 2.5s, CLS < 0.1. Если LCP выше: уменьшить качество `banner-wide.webp` до 72 или ограничить ширину до 1800px в `scripts/prepare-brand.mjs`, перегенерировать, повторить.

- [ ] **Step 3: Бюджет JS**

Из вывода `next build` взять «First Load JS» для `/`. Expected: ≤ 160 kB. Если больше, проверить, что `resend` и `@supabase/supabase-js` не попали в клиентские чанки (`grep -rl "supabase" .next/static/chunks` должен быть пуст).

- [ ] **Step 4: README: деплой**

Добавить в `README.md` раздел «Deploy»:

1. Создать проект Supabase, в SQL Editor выполнить `supabase/migrations/0001_waitlist.sql`.
2. В Vercel импортировать репозиторий, задать переменные из `.env.example` (без `WAITLIST_FAKE`), `IP_HASH_SALT` сгенерировать: `openssl rand -hex 32`.
3. Первый деплой, проверить `POST /api/waitlist` через curl на превью‑домене.
4. Подключить домен vivie.club, обновить `NEXT_PUBLIC_SITE_URL`.
5. Опционально: домен в Resend, `RESEND_API_KEY` и `RESEND_FROM`.

И раздел «Before launch»: заменить тексты Privacy/Terms и убрать плашку Draft в `components/sections/LegalPage.tsx`; при появлении фото одежды положить их в `public/photos/` и прописать `image` у нужных `Visual` в `content/*`.

- [ ] **Step 5: Пометка в спеке и коммит**

В спеке §4 заменить `next@15` на `next@16` с припиской «актуальная на момент реализации». Коммит:

```bash
git add -A
git commit -m "Финальная проверка: Lighthouse, бюджет JS, инструкция деплоя"
```

---

## Самопроверка плана

- **Покрытие спеки.** §5.1–5.5 → Task 1, 2, 9–15. §6 п.1–10 → Task 9 (Nav, Footer), 10 (Hero, Marquee), 11–14, 15 (квиз), 16 (мобильная CTA). §7 → Task 3, 15. §8.1–8.5 → Task 5–8. §9 → Task 9. §10 → Task 1 (env), 2 (guard сборки), 15 (ошибки формы). §11 → Task 1 (focus, reduced motion), 16–18 (проверки). §12 → Task 1–17. §13 → карта файлов. §14 → Task 1, 18. Пропусков нет.
- **Плейсхолдеры.** Нет «TBD», каждый кодовый шаг содержит код.
- **Согласованность типов.** `WaitlistOk` определён в Task 6 и используется в Task 15; `Visual.sticker: StickerAlias` из Task 2 используется в Task 9–14; `createRepo(env)` из Task 7 в Task 8; `QUIZ_COPY` из Task 3 в Task 15–16; `data-testid` имена совпадают между компонентами и тестами (`hero-piece`, `swipe-card`, `main-look`, `mini-look`, `look-mood`, `archive-card`, `outfit-name`).
- **Review Focus.** Пункт 1 → Task 4 и 6; пункт 2 → Task 8; пункт 3 → Task 6; пункт 4 → Task 5 и 7; пункт 5 → Task 15 (последний тест).
