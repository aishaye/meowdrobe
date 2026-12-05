# Перенос дизайна V15 — план реализации

**Цель:** визуал лендинга один в один по прототипу V15, функциональность и бэкенд без изменений.
**Спека:** `docs/superpowers/specs/2026-10-27-v15-design-port.md`. Референс вёрстки: `docs/handoff-v15-structure.html`.

Порядок: каждая задача заканчивается зелёным `npm test` и коммитом на русском.

- [x] 1. Основа: шрифты через `next/font/google` в `app/layout.tsx`, `body.grain`,
      `app/globals.css` с итоговым каскадом V15 (токены, типографика, все классы секций,
      брейкпоинты, reduced motion). `Placeholder` в бумажном стиле, тест заглушки.
- [x] 2. Каркас: `Nav` (текстовый бренд, difference, drawer `.mobile-menu`), `Footer`,
      `Marquee`, `MobileQuizCta`, `Cta`, `Chip`, `SectionHead` на классах V15.
- [x] 3. `Hero`: `.hero-stage`, ленты, шесть `.piece` с перетаскиванием, центральная карточка.
      Тест поднятой карточки через `data-top`.
- [x] 4. `LookLab` + `SwipeStack`: `.focus-look`, `.tile-panel`, `.item-swipe-wrap`, `.item-card`.
- [x] 5. `Archive`: `.scatter` с s1…s11 на всех ширинах, `.overlay-note`, hand-note.
- [x] 6. `StyleMemory`: `.outfit-stage`, `.outfit-piece`, `.look-stamp`, `.randomizer-controls`.
- [x] 7. `Week`: `.weather-week`, `.weather-day`.
- [x] 8. `StyleQuiz`: `.quiz-section-v15`, стикеры‑флоатеры, шаги, форма email в стиле
      `.quiz-email`, загрузка, вердикт.
- [x] 9. `LegalPage`, `not-found`.
- [x] 10. Проверка: `npm test`, `typecheck`, `lint`, `build`, `test:e2e`; скриншоты 1280/390
      против прототипа; README (шрифты, заглушки, `index.html` не в git).
