# Meowdrobe

A wardrobe app with a cat mascot: photograph your clothes, build outfits, plan the week and pack for trips.
Built with React Native (Expo) and Supabase. The iPhone app is in `apps/mobile`.

**For testers:** see the testing guide shared with this project (TestFlight link and demo video).

---


Монорепо проекта: лендинг, мобильное приложение и общая база Supabase.

| Папка | Что это |
| --- | --- |
| `apps/web` | Лендинг Next.js и waitlist (Vercel). См. `apps/web/README.md` |
| `apps/mobile` | Мобильное приложение Expo (iOS, Android) (фаза 1 реализована: Closet, аутфиты, кошка, онбординг, аккаунт) |
| `packages/db` | Типы базы, сгенерированные Supabase CLI, и доменные константы |
| `supabase` | Миграции и локальная конфигурация Supabase |
| `docs` | Спецификации и планы |

## Команды из корня

- `npm install` — ставит зависимости всех workspaces
- `npm run web:dev` — лендинг на http://localhost:3100
- `npm run mobile:start` — Expo dev server
- `npm run db:start`, `npm run db:reset`, `npm run db:test`, `npm run db:types` — локальный Supabase (нужен Docker)
- `npm test`, `npm run typecheck` — по всем workspaces

Требуется Node.js 24.3 или новее.
