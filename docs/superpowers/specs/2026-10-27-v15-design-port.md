# VIVIE CLUB — перенос дизайна V15 на лендинг. Дизайн‑спецификация

Дата: 2026-10-27
Статус: утверждена в чате (пользователь: «this is the design that you have to use», «с заглушками»)

## 1. Цель

Заменить визуальный слой лендинга (ветка `feat/landing`) на дизайн прототипа V15
один в один. Прототип лежит в корне как `index.html` (8 МБ, с встроенными фото) и в
`docs/handoff-v15-structure.html` (то же самое без картинок; это рабочий референс,
`index.html` в git не попадает).

Функциональность не меняется: квиз из трёх шагов, форма email с согласием,
запись в Supabase через `POST /api/waitlist`, счётчик Batch 01, страницы Privacy
и Terms, drawer навигации, перетаскивание карточек, свайп, рандомайзер, фильтры.

## 2. Утверждённые решения

| Вопрос | Решение |
| --- | --- |
| Визуал | V15 без изменений: бумажная палитра, Instrument Serif / Space Grotesk / IBM Plex Mono, рамки 1px `#111`, смещённые жёсткие тени, зерно, рваный край секций, чёрная бегущая строка |
| Фото одежды из V15 | Не используются (права не подтверждены). На их месте заглушки, см. §5 |
| Стикеры квиза из V15 (Prada, Coke, kiss и т. п.) | Не используются: чужие товарные знаки. Вместо них стикеры кошки из `brand-src/` |
| Кнопки «Continue with Apple / Google» | В V15 помечены как заглушки без входа. Остаётся существующая форма email + согласие, оформленная в стиле V15 |
| Порядок шагов квиза | Как сейчас: 3 ответа → форма email → загрузка → вердикт с позицией. (В V15 вердикт шёл до входа, но позиция приходит с сервера) |
| Шрифты | `next/font/google`: Instrument Serif 400 (normal + italic), Space Grotesk 400/500/600, IBM Plex Mono 400/500. Самохостинг при сборке |
| Tailwind | Остаётся подключённым, но вёрстка лендинга идёт классами V15 в `app/globals.css`, чтобы совпадать с прототипом буквально |
| Бэкенд, API, контент | Не трогаются |

Вне объёма: OAuth, «tear‑open» waitlist, курсор‑точка, тестер шрифтов,
реферальная панель. Всё это в финальном каскаде V15 либо выключено, либо
отсутствует в разметке.

## 3. Визуальная система (итог каскада V15)

Токены (`:root`): `--ink #111`, `--paper #f7f7f4`, `--cream #fff`,
`--silver #c9ccd1`, `--oxblood #7a1028`, `--hot #ff4f91`,
`--line rgba(17,17,17,.22)`, `--pad clamp(18px,3vw,48px)`,
`--shadow 6px 6px 0 rgba(17,17,17,.10)`.

Типографика:

- `h1`: Instrument Serif 400, `clamp(54px,7.8vw,104px)`, line-height .9,
  letter-spacing −.035em, uppercase, max-width 760px. ≤440px: `clamp(42px,12vw,58px)`;
  ≤390px: `clamp(39px,11.5vw,52px)`.
- `.display` (h2): `clamp(42px,6.4vw,78px)`, line-height .92, max-width 860px.
  ≤440px: `clamp(34px,9.8vw,46px)`; ≤390px: `clamp(31px,9.3vw,41px)`.
- Метки (`.tag`, `.kicker`, `.chip`, `.pill`, `.tape`, `.cap`, `.mini-name`,
  подписи): IBM Plex Mono 500, 8–11px, uppercase, letter-spacing .06–.14em.
- Текст интерфейса: Space Grotesk.
- Рукописные ремарки `.hand-note`: Instrument Serif italic 22px, поворот −4°;
  `.red-pencil` цвета `--oxblood` с подчёркиванием.

Поверхности: белые или `#f7f4ef` карточки с рамкой `1px solid #111`, без
скругления, тень `6px 6px 0 rgba(17,17,17,.10)`. Кнопка `.cta`: чёрная, тень
`3px 3px 0 #111`, при hover сдвиг на −1px и тень 5px. Секции с фоном `--paper`,
нижней границей и зубчатым краем через `section::after`. Зерно `body.grain::before`
(точки 9px, opacity .12, multiply). Фон страницы: мягкие радиальные пятна на
`#f5efe8 → #f2ede7`.

## 4. Секции

Контейнер `main.site` 1200px. Брейкпоинты V15: 1000, 768/760, 440, 390.

1. **Nav**: фиксированная, `mix-blend-mode: difference`, белый текст. Слева
   текстовый бренд «VIVIE WARDROBE» (без логотипа‑картинки), справа Look Lab /
   Archive / Style / Week и «GET ACCESS ↗» в рамке. ≤768px: только гамбургер 44px;
   drawer `.mobile-menu` чёрный на весь экран, ссылки Instrument Serif
   `clamp(34px,12vw,64px)`, поведение (focus trap, Escape, закрытие по клику) без изменений.
2. **Hero**: `min-height 100svh`, сетка `1.06fr .94fr`. Слева kicker
   «VIVIE WARDROBE / PRIVATE BETA / MAXIMALIST CONCEPT», h1, пилюли и CTA
   «Request access ↗» на `#stylequiz`. Справа `.hero-stage` на линованной
   бумаге с ярлыком «VIVIE / WARDROBE / FILE_001», четыре ленты `.tape`,
   шесть перетаскиваемых `.piece` (заглушки), центральная «телефонная» карточка
   с рамкой 10px `#111` и радиусом 30px, подпись «Wear this.» Instrument Serif,
   `.tape-note` «drag the pieces ↘».
3. **Marquee**: чёрная полоса, мономоноширинный текст `#f3efe9`.
4. **Look Lab**: чипы, `.focus-look` 720px с ярлыками и нижним градиентом,
   «Save look» как `.cta.alt`, 2×2 `.mini-card`. Ниже `.item-swipe-wrap`:
   `.paper-label`, копия Instrument Serif, две кнопки `.swipe-action`,
   стопка `.item-card` с бейджем DRAG, подписями SKIP/KEEP и `.drag-guide`.
5. **Archive**: заголовок, `.hand-note.red-pencil`, чипы, `.scatter`
   с позициями s1…s11 на всех ширинах (высота 900 / 1060 / 1260 / 1080 / 1020),
   `.overlay-note`. Фильтр приглушает чужие категории до opacity .18.
6. **Style Memory**: `.randomizer-demo`, `.outfit-stage` с подписью LOOK BOARD,
   пять `.outfit-piece` (top/layer/bottom/shoes/bag) на позициях V15, `.look-stamp`;
   справа `.paper-label`, `.hand-note`, пять строк и чёрная кнопка «Randomize look ↻».
7. **Week**: `.week-film` со snap, `.weather-day` с чёрной шапкой (день, описание,
   иконка, температура Instrument Serif 38px), фото 4/5 на `#f4f4f1`, подвал.
8. **Quiz** (`#stylequiz`, `.quiz-section-v15`): плавающие стикеры кошки с
   тенью `4px 4px 0 #000` и лёгкой «физикой» только при `pointer: fine`,
   intro с «Batch 01 · …», карточка 1000px с прогрессом, шаги `energy-grid`,
   `lie-list` (при выборе «штамп» стикером `icon.heart-bubble`), `split-choice`;
   форма email в стиле `.quiz-email` (поле с нижней линией 16px, чекбокс, кнопка
   как `.provider-btn.apple`); загрузка `.flash-line`; вердикт `.verdict-grid`.
9. **Footer**: три моноширинных блока: © 2026, Contact, Privacy / Terms.
10. **Mobile CTA** `.quiz-mobile-cta-v15` ≤760px, скрывается, когда квиз виден.
11. **Privacy / Terms / 404**: та же бумага, узкая колонка 720px, h1 Instrument Serif.

## 5. Заглушки вместо фото (моё решение)

Компонент `Placeholder` остаётся точкой подмены: как только у `Visual` появится
`image`, он показывает фото через `next/image`. Пока фото нет: белая карточка на
точечной бумаге (`radial-gradient` точки 10px), внутри штриховая рамка с отступом
10px, по центру стикер кошки в `filter: grayscale(1)` (серебро вместо лилового,
чтобы попадать в палитру `--silver`), слева внизу ярлык `.cap` с подписью
(«Top / 001», «Look_004»). Размеры стикера: sm 56, md 96, lg 160.

## 6. Тесты

Логика не меняется, поэтому unit‑тесты остаются. Компонентные и e2e тесты правятся
там, где они завязаны на классы Tailwind или на отдельную мобильную сетку Archive:
`hero.test.tsx` (поднятая карточка по `data-top`), `interactions.spec.ts`
(scatter теперь на всех ширинах), `pages.spec.ts` (счётчик картинок). Проверка:
`npm test`, `npm run typecheck`, `npm run lint`, `npm run build`,
`npm run test:e2e`, скриншоты 1280 и 390 рядом с прототипом.
