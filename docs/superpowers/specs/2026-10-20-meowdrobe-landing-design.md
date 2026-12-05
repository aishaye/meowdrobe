# VIVIE CLUB — лендинг с рабочим waitlist. Дизайн‑спецификация

Дата: 2026-10-20
Статус: на утверждении

## 1. Цель

Публичный сайт VIVIE WARDROBE (домен vivie.club): лендинг private beta
сервиса для стилизации гардероба с рабочим списком ожидания. Сайт
переносит утверждённую структуру и интерактивы прототипа V15
(`docs/handoff-v15-structure.html`, `docs/handoff-v15-README.md`) в
Next.js и перекрашивает их в бренд‑эстетику Y2K: фиолетово‑хромовая
палитра, объёмный логотип, кошка‑маскот и её стикеры.

Успех первой версии:

- Сайт открывается на vivie.club с Vercel, проходит Lighthouse без
  красных зон на мобильном.
- Посетитель проходит квиз, оставляет email, получает архетип и номер
  в очереди. Запись лежит в Supabase.
- Нет мёртвых ссылок, нет заявлений, которые не подтверждены данными.
- Нет фото с неподтверждёнными правами.

## 2. Утверждённые решения

| Вопрос | Решение |
| --- | --- |
| Визуал | Y2K хром + кошка по бренд‑ассетам, структура секций из V15 |
| Объём | Лендинг + рабочий waitlist + страницы Privacy и Terms. Без OAuth и кабинета |
| Стек | Next.js 16 App Router, TypeScript, Tailwind v4, Vercel |
| База | Supabase Postgres, доступ только с сервера через service role key |
| Фото одежды из V15 | Не включать. Вместо них плейсхолдеры и стикеры кошки |
| Язык | Английский, тексты V15 переносятся как есть |

## 3. Вне объёма

- Вход через Apple/Google, личный кабинет, сохранение гардероба.
- Реальная погода и реальные образы: секции Week и Style Memory
  остаются демонстрацией с захардкоженными данными.
- Двуязычность, CMS, админка waitlist. Записи смотрятся в Supabase.
- Юридически выверенные тексты Privacy и Terms. Создаются черновики
  с пометкой для правки владельцем.

## 4. Стек и зависимости

- `next@16` (актуальная на момент реализации), `react@19`, `typescript`, `tailwindcss@4`.
- `@supabase/supabase-js` для записи в базу с сервера.
- `zod` для валидации тела запроса.
- `@vercel/analytics` без cookie, согласие не требуется.
- `resend` для приветственного письма. Включается только при наличии
  `RESEND_API_KEY`, иначе шаг пропускается.
- `sharp` в devDependencies для нарезки стикерпака.
- Тесты: `vitest`, `@testing-library/react`, `@playwright/test`.
- Шрифты через `next/font/google`: Unbounded (заголовки), Space
  Grotesk (интерфейс), IBM Plex Mono (технические подписи). Они
  самохостятся при сборке, запросов к Google в рантайме нет.

## 5. Визуальная система

### 5.1 Токены цвета (CSS custom properties в `app/globals.css`)

| Токен | Значение | Роль |
| --- | --- | --- |
| `--bg` | `#0a0612` | Основной фон |
| `--bg-2` | `#160b24` | Фон секций‑подложек |
| `--lilac` | `#c9a6ff` | Основной акцент, ссылки, рамки |
| `--orchid` | `#e58cff` | Второй акцент, подсветка |
| `--pink` | `#ff7ad9` | Сердечки, активные состояния |
| `--chrome-1` | `#f4f0ff` | Светлый край хрома |
| `--chrome-2` | `#b9b4c9` | Середина хрома |
| `--chrome-3` | `#6e6880` | Тёмный край хрома |
| `--ink` | `#1a1026` | Текст на светлых хромовых плашках |
| `--text` | `#f3eefc` | Основной текст |
| `--muted` | `rgba(243,238,252,.62)` | Второстепенный текст |
| `--glass` | `rgba(255,255,255,.07)` | Стеклянные панели |
| `--line` | `rgba(201,166,255,.28)` | Разделители |

Хромовый градиент заголовков: `linear-gradient(180deg, var(--chrome-1)
0%, var(--chrome-2) 48%, var(--chrome-3) 52%, var(--chrome-1) 100%)` с
`background-clip: text` и тонкой тёмно‑фиолетовой обводкой через
`text-shadow`. Фиолетовый вариант для акцентных слов: тот же приём
с `--orchid` и `--lilac`.

### 5.2 Типографика

- Заголовки h1 и `.display`: Unbounded 800, `clamp(44px, 7.5vw, 120px)`,
  межбуквенный интервал `-0.04em`, верхний регистр.
- Интерфейс и абзацы: Space Grotesk 400/600, 15–17px.
- Технические подписи, бегущая строка, номера: IBM Plex Mono 400,
  10–11px, верхний регистр, интервал `0.08em`.

### 5.3 Бренд‑ассеты

Исходники лежат в `brand-src/` и в репозиторий коммитятся как есть.
Скрипт `scripts/prepare-brand.mjs` готовит `public/brand/`:

- `logo-wide.png` и `logo-square.png`: обрезка прозрачных полей,
  экспорт в 1600px и 800px по ширине, PNG с альфой.
- `banner-hero.webp` из `brand-src/banner-hero.png` (1672×941),
  `banner-wide.webp` из `brand-src/banner-wide.png` (2172×724),
  качество 82, целевой размер каждого не более 300 КБ.
- `stickers/`: нарезка `brand-src/sticker-sheet.png` (1536×1024, с
  альфой) на отдельные PNG. Алгоритм: порог по альфа‑каналу, поиск
  связных областей, отбрасывание областей меньше 40×40px, обрезка
  по bounding box с полем 6px, ресайз до 512px по большей стороне.
  Файлы именуются по строкам и колонкам: `cat-r1c1.png` … `cat-r4c9.png`
  для 36 кошек и `icon-01.png` … `icon-13.png` для нижнего ряда.
  Результат фиксируется в `content/stickers.ts` с человекочитаемыми
  алиасами (`cat.headphones`, `cat.laptop`, `cat.coffee`, `cat.camera`,
  `cat.shopping`, `cat.sleeping`, `cat.beanie`, `cat.heart`,
  `icon.bag`, `icon.hanger`, `icon.laptop`, `icon.phone`, `icon.camera`,
  `icon.coffee`, `icon.star`, `icon.sparkle`, `icon.plane`,
  `icon.clothes`, `icon.heart-bubble`). Если автоматическая нарезка
  склеит соседние стикеры, координаты для проблемных областей
  задаются вручную в том же скрипте.

### 5.4 Плейсхолдеры вместо фото

Любой элемент контента, который в V15 был фотографией, описывается
объектом `{ id, label, category, sticker, image? }`. Пока `image`
не задан, рендерится компонент `Placeholder`: стеклянная карточка с
хромовой рамкой, мягким фиолетовым градиентом, стикером по центру и
подписью категории в моно‑шрифте. Когда владелец добавит фото в
`public/photos/` и пропишет `image`, компонент покажет его через
`next/image` без изменения разметки секций.

Соответствие категорий стикерам: tops → `icon.hanger`, layers →
`icon.clothes`, bottoms → `icon.hanger` с другим оттенком, shoes →
`icon.star`, bags → `icon.bag`. «Образы» в Look Lab, Style Memory и
Week показывают кошек в разных позах.

### 5.5 Движение

- Бегущая строка, автопрокрутка рандомайзера и парящие стикеры квиза
  отключаются при `prefers-reduced-motion: reduce`.
- Переходы 180–280ms, easing `ease`. Никакого кастомного курсора.
- Hover‑подъём карточек, лёгкий параллакс стикеров в hero только на
  устройствах с `pointer: fine`.

## 6. Структура страницы `/`

Контейнер `max-width: 1200px`, боковые поля `clamp(18px, 3vw, 48px)`,
целевые ширины 390, 440 и 1200+. Все данные секций лежат в `content/`.

1. **Nav** (`components/sections/Nav.tsx`). Фиксированная, стеклянная.
   Слева `logo-wide` высотой 28px, справа ссылки Look Lab, Archive,
   Style, Week и кнопка GET ACCESS, ведущая к `#stylequiz`. На ширине
   меньше 900px гамбургер открывает полноэкранный drawer с теми же
   ссылками, фокус запирается внутри, Escape закрывает, `body` не
   скроллится.
2. **Hero**. Фон `banner-wide.webp` с затемнением к низу. Слева
   kicker `VIVIE WARDROBE / PRIVATE BETA`, h1 «See it. Style it. Wear
   more of it.», пилюли «Outfit shuffle», «Visual closet», CTA «Request
   access ↗». Справа сцена с шестью перетаскиваемыми карточками
   (Pointer Events, как в V15) и центральной «телефонной» карточкой
   с кошкой `cat.heart` и текстом «Wear this.». Четыре «ленты»
   с подписями из V15. На мобильном сцена под текстом, высота 60vh.
3. **Marquee**. Строка из V15, дублируется для бесшовности, хромовый
   текст на фиолетовой полосе.
4. **Look Lab** (`#looklab`). Чипы настроений Clean, Y2K, Night, Soft,
   Maximal и Shuffle. Большая карточка образа с подписями погоды,
   повода и настроения, кнопка Save look переключает состояние
   «Saved» только локально. Справа четыре мини‑карточки `Look_004`,
   `Look_007`, `Look_011`, `Look_014`; клик делает её основной.
   Ниже блок swipe keep/skip: стопка из трёх карточек `ITEM_001`…,
   перетаскивание по горизонтали с подписями SKIP и KEEP, кнопки
   дублируют жест. Карточки циклически возвращаются в конец.
5. **Archive** (`#archive`). Чипы All, Tops, Layers, Bottoms, Shoes,
   Bags. Поле «разбросанных» карточек по координатам V15; активный
   фильтр приглушает остальные до 18% непрозрачности. Заметка
   «Search visually. Remember faster. Rediscover what is already
   yours.» и рукописная ремарка «things I forgot I owned» в сиреневом.
   На мобильном поле превращается в сетку 2 колонки.
6. **Style Memory** (`#style`). Сцена из пяти слотов top, layer,
   bottom, shoes, bag; три набора outfits из V15 по данным, кнопка
   «Randomize look ↻» переключает набор с анимацией 180ms.
   Автопереключение каждые 2.6s останавливается при наведении и при
   reduced motion.
7. **Week** (`#plan`). Семь карточек MON–SUN с погодой, температурой и
   подписями из V15, горизонтальный скролл со snap на мобильном.
8. **Style Quiz + Waitlist** (`#stylequiz`). См. раздел 7.
9. **Footer**. `VIVIE WARDROBE © 2026`, `Contact` на
   `mailto:hello@vivie.club`, ссылки `/privacy` и `/terms`, маленький
   `logo-square`.
10. На мобильном липкая кнопка «TAKE THE STYLE PLACEMENT ↗», скрыта,
    когда квиз в зоне видимости.

## 7. Квиз и waitlist на клиенте

Состояние квиза: `{ step: 0|1|2|'email'|'loading'|'verdict', answers:
{ energy?, lie?, priority? }, email, consent, submit: idle|pending|
error|done, result? }`. Держится в компоненте `StyleQuiz`, при
перезагрузке страницы сбрасывается.

Шаги и варианты повторяют V15 дословно:

- `energy`: archival, minimal, techno, maximal.
- `lie`: nothing, later, remember.
- `priority`: styling, archive.

Прогресс из трёх делений. После третьего ответа вместо кнопок
Apple/Google показывается форма: поле email, чекбокс согласия с текстом
«I agree to receive VIVIE WARDROBE beta updates by email. See Privacy
Policy.», кнопка «Secure my spot in Batch 01». Кнопка заблокирована,
пока email не проходит проверку формата и чекбокс не отмечен.

Отправка: экран `loading` со строкой «DIGITIZING ARCHIVE…», затем
«READING YOUR ROTATION…», минимум 900ms, чтобы не мигало. Затем
`verdict`: kicker «THE VERDICT IS READY.», архетип, текст архетипа,
строка «You're in Batch {batch}. Position #{position}.» и подсказка
«Check your inbox» только если письмо включено на сервере (сервер
возвращает `emailSent`).

Архетип считается функцией `computeArchetype(energy)` в
`lib/archetype.ts` и повторяет V15:

| energy | name | copy |
| --- | --- | --- |
| archival | Archival Curator | You keep pieces because they carry references, eras, and stories — even when only a fraction of the wardrobe is in heavy rotation. |
| minimal | Precision Editor | You want fewer decisions, cleaner combinations, and a wardrobe where every piece earns its place. |
| techno | Future Constructor | You dress through contrast, silhouette, and experimentation — your wardrobe works best as a system you can remix. |
| maximal | Eclectic Collector | You build looks through layering, texture, and instinct. More options are good — as long as they are visible and usable. |

Архетип считается и на клиенте для мгновенного показа, и на сервере
для записи в базу. Источник истины одна функция.

Строка доступности над квизом: по умолчанию «Batch 01 · 5,000 curator
places». Когда занятых мест не меньше `WAITLIST_SHOW_COUNT_FROM`,
строка становится «Batch 01 · {taken} of 5,000 places claimed». Данные
берутся с `GET /api/waitlist/count` при монтировании секции; при
ошибке остаётся строка по умолчанию.

## 8. Серверная часть waitlist

### 8.1 Таблица `waitlist` (миграция `supabase/migrations/0001_waitlist.sql`)

| Колонка | Тип | Примечание |
| --- | --- | --- |
| `id` | uuid, pk | `gen_random_uuid()` |
| `position` | bigint, unique | из sequence `waitlist_position_seq`, порядковый номер |
| `email` | text, unique | нормализован: trim + lower case |
| `energy` | text | один из четырёх значений, check constraint |
| `lie` | text | check constraint |
| `priority` | text | check constraint |
| `archetype` | text | ключ архетипа |
| `batch` | smallint | 1, если `position <= WAITLIST_BATCH_SIZE`, иначе 2 |
| `consent_at` | timestamptz | момент согласия |
| `source` | text, null | utm или метка источника |
| `ip_hash` | text | sha256(ip + `IP_HASH_SALT`) |
| `user_agent` | text, null | обрезан до 256 символов |
| `created_at` | timestamptz | `now()` |

RLS включён, политик для `anon` и `authenticated` нет. Все обращения
идут с сервера через service role key. Индекс по `ip_hash, created_at`
для rate limit.

### 8.2 `POST /api/waitlist`

Запрос:

```json
{
  "email": "a@b.co",
  "consent": true,
  "answers": { "energy": "archival", "lie": "nothing", "priority": "styling" },
  "source": "landing"
}
```

Ответы:

| Код | Тело | Когда |
| --- | --- | --- |
| 200 | `{ ok: true, status: "created", position, batch, archetype, emailSent }` | новая запись |
| 200 | `{ ok: true, status: "existing", position, batch, archetype, emailSent: false }` | email уже есть; ответы не перезаписываются |
| 400 | `{ ok: false, error: "invalid_email" \| "consent_required" \| "invalid_answers" }` | валидация zod |
| 429 | `{ ok: false, error: "rate_limited" }` | с одного `ip_hash` за последний час уже создано 5 записей. Повторы существующего email строк не создают и в лимит не входят |
| 500 | `{ ok: false, error: "server_error" }` | любая ошибка базы или неожиданная |

Поток обработчика: распарсить и провалидировать тело → посчитать
`ip_hash` из `x-forwarded-for` → `repo.countRecentByIp` → при
превышении 429 → `computeArchetype` → `repo.insertOrGet` (вставка,
при конфликте по email возврат существующей строки) → если `created`
и настроен Resend, отправить письмо, ошибку письма только залогировать
→ вернуть ответ. Логи без email в открытом виде.

### 8.3 `GET /api/waitlist/count`

Возвращает `{ taken, cap }`, где `taken` — число строк с `batch = 1`,
`cap = WAITLIST_BATCH_SIZE`. Заголовок `Cache-Control: s-maxage=60,
stale-while-revalidate=300`.

### 8.4 Репозиторий

Интерфейс `WaitlistRepo` в `lib/waitlist/repo.ts`:
`insertOrGet(entry)`, `countBatch(batch)`, `countRecentByIp(ipHash,
sinceMs)`. Две реализации: `SupabaseWaitlistRepo` и
`MemoryWaitlistRepo`. Выбор через `createRepo()`: если
`WAITLIST_FAKE=1`, память, иначе Supabase. В продакшене при
`WAITLIST_FAKE=1` `createRepo` бросает ошибку при старте.

### 8.5 Письмо

Тема «You're in VIVIE WARDROBE Batch {batch}». Текст: архетип, номер
в очереди, одна строка о том, что приглашения придут позже, ссылка на
Privacy. Отправитель из `RESEND_FROM`. Только plain text и простой HTML
без трекинг‑пикселей.

## 9. Страницы `/privacy` и `/terms`

Серверные компоненты с текстом из `content/legal.ts`. Черновики
покрывают: какие данные собираем (email, ответы квиза, хеш IP,
user agent), зачем, где хранятся (Supabase), срок, как удалить
(письмо на hello@vivie.club), аналитика без cookie. В начале каждой
страницы комментарий в коде и видимая плашка «Draft — review before
launch», которую владелец убирает после правки. Та же стилистика,
узкая колонка 720px.

## 10. Ошибки и состояния

- Невалидный email и отсутствие согласия блокируют кнопку, под полем
  короткая подсказка.
- Ошибка сети, 429 или 500: экран `error` с сообщением («Something
  glitched. Your answers are safe.» для 500 и сети, «Too many tries,
  take a breath and retry in a bit.» для 429) и кнопкой Retry.
  Ответы и email не теряются.
- `existing`: вердикт показывается как обычно, строка «You were
  already in. Position #{position}.»
- Отсутствие `SUPABASE_URL` или `SUPABASE_SERVICE_ROLE_KEY` без
  `WAITLIST_FAKE=1` валит первый запрос к API понятной ошибкой в логах
  и 500 клиенту. Проверка переменных вынесена в `lib/env.ts` с zod.
- Если `public/brand/stickers` не сгенерирован, сборка падает с
  подсказкой запустить `npm run brand`.

## 11. Доступность, адаптив, производительность

- Все варианты квиза и чипы — настоящие `button`, видимый
  `focus-visible` в сиреневом.
- Перетаскивание карточек в hero декоративно; swipe имеет кнопки.
- Контраст текста на фоне не ниже 4.5:1; хромовый текст используется
  только для заголовков 32px и больше.
- `next/image` с явными размерами, hero‑баннер с `priority`.
- Бюджет: первая загрузка JS не более 160 КБ gzip, LCP на мобильном
  до 2.5s на Fast 3G в Lighthouse.
- Семантика: один `h1`, секции с `aria-labelledby`, drawer с
  `role="dialog"`.

## 12. Тестирование

Разработка по TDD: тест пишется до кода для каждой функции ниже.

Unit (Vitest):

- `computeArchetype`: четыре значения и ошибка на неизвестном.
- `waitlistRequestSchema`: валидный запрос, пустой email, email без
  домена, `consent: false`, неизвестный `energy`, нормализация email.
- `handleWaitlist(repo, input)` с `MemoryWaitlistRepo`: создание,
  повтор того же email даёт `existing` с тем же `position`, шестая
  попытка с одного IP даёт 429, позиция 5001 получает `batch: 2`,
  ошибка репозитория даёт 500.
- `MemoryWaitlistRepo` сам по себе: конфликт по email, счётчики.

Компонентные (Vitest + Testing Library):

- `StyleQuiz`: три клика ведут к форме, кнопка заблокирована без
  согласия, успешный ответ показывает вердикт с позицией, 429
  показывает сообщение и Retry.

E2E (Playwright, `next dev` с `WAITLIST_FAKE=1`):

- Десктоп и 390px: пройти квиз, отправить email, увидеть вердикт.
- Повторная отправка того же email даёт «already in».
- `/privacy` и `/terms` отвечают 200 и содержат заголовок.
- Фильтр Archive меняет видимость карточек; swipe‑кнопки меняют
  верхнюю карточку.

Ручная проверка перед запуском по списку из `docs/handoff-v15-README.md`.

## 13. Структура репозитория

```
app/
  layout.tsx  page.tsx  globals.css  not-found.tsx
  privacy/page.tsx  terms/page.tsx
  api/waitlist/route.ts  api/waitlist/count/route.ts
components/
  ui/        Chip Cta GlassCard Sticker Placeholder Marquee
  sections/  Nav Hero LookLab Archive StyleMemory Week StyleQuiz Footer
content/     looks.ts archive.ts outfits.ts week.ts quiz.ts legal.ts stickers.ts
lib/
  env.ts  archetype.ts
  waitlist/  schema.ts service.ts repo.ts supabase-repo.ts memory-repo.ts email.ts
supabase/migrations/0001_waitlist.sql
scripts/prepare-brand.mjs
brand-src/   исходные PNG
public/brand/  logo-*.png banner-*.webp stickers/*.png
tests/unit  tests/component  tests/e2e
docs/        спецификации, хендофф V15
```

## 14. Переменные окружения и деплой

| Переменная | Обязательна | Назначение |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | да | абсолютные ссылки, OG‑теги |
| `SUPABASE_URL` | да в проде | URL проекта |
| `SUPABASE_SERVICE_ROLE_KEY` | да в проде | серверный ключ |
| `IP_HASH_SALT` | да в проде | соль для хеша IP |
| `WAITLIST_BATCH_SIZE` | нет, по умолчанию 5000 | размер Batch 01 |
| `WAITLIST_SHOW_COUNT_FROM` | нет, по умолчанию 50 | порог показа счётчика |
| `RESEND_API_KEY`, `RESEND_FROM` | нет | письмо включается при наличии обоих |
| `WAITLIST_FAKE` | только dev и тесты | репозиторий в памяти |

Деплой: проект на Vercel из GitHub‑репозитория, переменные в Vercel,
миграция применяется в Supabase SQL Editor или `supabase db push`.
`.env.example` с полным списком. Домен vivie.club подключается в
Vercel после первого успешного деплоя.

## 15. Риски и допущения

- Нарезка стикерпака может потребовать ручных координат для
  слипшихся стикеров. Это локализовано в одном скрипте.
- Баннеры содержат кошку, вписанную в композицию 16:9. На узких
  экранах hero показывает фрагмент с кошкой через `object-position`.
- Тексты Privacy и Terms не являются юридической консультацией и
  требуют правки до публикации.
- Число 5,000 мест теперь подкреплено лимитом в базе, но маркетинговый
  смысл «curator places» остаётся на владельце.
