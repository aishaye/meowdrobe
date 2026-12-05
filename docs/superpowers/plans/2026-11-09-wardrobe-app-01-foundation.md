# Wardrobe App, план 1 из 3: монорепо, база данных, каркас приложения

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Перевести репозиторий в монорепо `apps/web` + `apps/mobile` + `packages/db`, накатить схему гардероба с RLS и приватным Storage, поднять приложение Expo с темой, пятью табами и анонимной сессией Supabase.

**Architecture:** Лендинг переезжает в `apps/web` без изменения поведения, Vercel получает Root Directory `apps/web`. Миграция `0002_wardrobe.sql` создаёт семь таблиц с политиками `owner_id = auth.uid()`, bucket `wardrobe` и RPC удаления аккаунта; политики проверяются pgTAP‑тестами на локальном Supabase. Приложение Expo SDK 58 с expo-router: тема из одного файла токенов (purple по умолчанию, paper для сравнения), `AuthProvider` создаёт анонимную сессию при первом запуске, пять табов с честными заглушками.

**Tech Stack:** npm workspaces, Next.js 16 (без изменений), Supabase CLI + Docker + pgTAP, Expo SDK 58, expo-router, `@supabase/supabase-js`, `expo-secure-store`, `@react-native-async-storage/async-storage`, `aes-js`, `jest-expo` (Jest 30), `@testing-library/react-native` ≥ 14, zod.

**Spec:** `docs/superpowers/specs/2026-11-09-wardrobe-app-phase1-design.md`

Планы 2 (Closet: места, вещи, добавление, поиск, перенос) и 3 (аутфиты, кошка, онбординг, настройки, QA) пишутся после выполнения этого плана, потому что опираются на его интерфейсы.

## Global Constraints

- Node.js ≥ 24.3 (SDK 58 не поддерживает 24.2 и нечётные версии).
- Expo SDK 58, создание только `npx create-expo-app --template default@sdk-58`.
- Папки приложений: `apps/web`, `apps/mobile`, общий пакет `packages/db`, миграции в `supabase/migrations` в корне.
- Все новые таблицы в `public` с включённым RLS, политики `owner_id = auth.uid()` на select/insert/update/delete, `owner_id` с default `auth.uid()`.
- Bucket `wardrobe` приватный; доступ только к объектам, у которых первая папка пути равна `auth.uid()::text`.
- В приложении только `EXPO_PUBLIC_SUPABASE_URL` и `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`; service role никогда не попадает в `apps/mobile`.
- Темы: `purple` (по умолчанию) и `paper`; переключение через `EXPO_PUBLIC_THEME`; неизвестное значение означает `purple`.
- Шрифты: Instrument Serif 400 (заголовки), Space Grotesk 400/500/600 (интерфейс), IBM Plex Mono 500 (метки). Основной текст 16, вторичный 14, метки не меньше 12.
- Нижняя навигация ровно `Home | Closet | Plan | Style | Friends`, иконка + видимая подпись, safe area.
- Тексты интерфейса на английском, без слоганов. Тексты заглушек не обещают данных, которых нет.
- Коммиты на русском языке, с trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- Тесты лендинга после переезда проходят без изменений логики (меняются только пути в конфигах).

## Review Focus

1. Первый запуск без сети: `getSession` даёт `null`, `signInAnonymously` падает. Пользователь должен увидеть экран с текстом ошибки и кнопкой «Retry», а не вечный сплэш. Тест в Task 7.
2. Переустановка приложения или пустой SecureStore: сессии нет, но приложение само создаёт новую анонимную сессию без формы входа. Тест в Task 7.
3. Второй пользователь не видит, не меняет и не удаляет строки и файлы первого ни в одной таблице и ни в Storage. pgTAP в Task 3.
4. `EXPO_PUBLIC_THEME=banana`: приложение стартует в теме purple, не падает. Тест в Task 6.
5. Повтор имени места у одного пользователя (`unique (owner_id, name)`) отклоняется базой, а у разных пользователей разрешён. pgTAP в Task 3.

---

### Task 0: Подготовка окружения

**Files:** нет изменений в репозитории.

- [ ] **Step 1: Проверить Node**

Run: `node -v`
Expected: `v24.3.0` или новее. Если `v24.2.0`, обновить: `nvm install 24 && nvm use 24` (или `brew upgrade node`), затем снова `node -v`.

- [ ] **Step 2: Запустить Docker и установить Supabase CLI**

```bash
open -a Docker
brew install supabase/tap/supabase
```

Run: `docker info >/dev/null && supabase --version`
Expected: номер версии без ошибок.

- [ ] **Step 3: Убедиться, что рабочее дерево чистое**

Run: `git status --porcelain | wc -l`
Expected: `0`.

### Task 1: Слить лендинг в main и создать ветку приложения

**Files:** нет изменений в файлах, только git.

- [ ] **Step 1: Проверить, что feat/landing опережает main без расхождений**

Run: `git fetch origin && git log --oneline main..feat/landing | wc -l && git log --oneline feat/landing..main | wc -l`
Expected: первое число > 0, второе `0` (fast-forward возможен).

- [ ] **Step 2: Слить и запушить**

```bash
git checkout main
git merge --ff-only feat/landing
git push origin main
```

Expected: `main` указывает на тот же коммит, что `feat/landing`.

- [ ] **Step 3: Создать ветку плана**

```bash
git checkout -b feat/mobile-foundation
```

### Task 2: Монорепо: лендинг в apps/web, Vercel Root Directory

**Files:**
- Move: всё содержимое лендинга → `apps/web/` (`app/`, `components/`, `content/`, `lib/`, `public/`, `scripts/`, `tests/`, `brand-src/`, `package.json`, `package-lock.json` (удаляется), `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `playwright.config.ts`, `vitest.config.mts`, `vitest.setup.ts`, `.env.example`, `.env.local`, `README.md` → `apps/web/README.md`)
- Create: `package.json` (корень), `README.md` (корень)
- Modify: `.gitignore`
- Keep in root: `docs/`, `supabase/`, `.vercel/`, `index.html` (игнорируется)

- [ ] **Step 1: Переместить файлы лендинга**

```bash
mkdir -p apps/web
git mv app components content lib public scripts tests brand-src apps/web/
git mv package.json tsconfig.json next.config.ts eslint.config.mjs playwright.config.ts vitest.config.mts vitest.setup.ts .env.example README.md apps/web/
mv .env.local apps/web/.env.local
git rm -q --cached package-lock.json && rm package-lock.json
rm -rf node_modules .next tsconfig.tsbuildinfo next-env.d.ts test-results
```

- [ ] **Step 2: Поправить путь контрольного листа стикеров**

В `apps/web/scripts/prepare-brand.mjs` строка `const DOCS = join(process.cwd(), 'docs', 'brand')` становится
`const DOCS = join(process.cwd(), '..', '..', 'docs', 'brand')`, чтобы лист по‑прежнему писался в корневой `docs/brand`.

- [ ] **Step 2a: Корневой package.json с workspaces**

Create `package.json`:

```json
{
  "name": "vivie-club-monorepo",
  "private": true,
  "workspaces": ["apps/*", "packages/*"],
  "engines": { "node": ">=24.3" },
  "scripts": {
    "web:dev": "npm -w apps/web run dev -- --port 3100",
    "web:test": "npm -w apps/web test",
    "web:e2e": "npm -w apps/web run test:e2e",
    "web:build": "npm -w apps/web run build",
    "mobile:start": "npm -w apps/mobile start",
    "mobile:test": "npm -w apps/mobile test",
    "test": "npm test --workspaces --if-present",
    "typecheck": "npm run typecheck --workspaces --if-present",
    "db:start": "supabase start",
    "db:reset": "supabase db reset",
    "db:test": "supabase test db",
    "db:types": "supabase gen types typescript --local --schema public > packages/db/src/database.types.ts"
  }
}
```

- [ ] **Step 3: Обновить .gitignore**

Replace `.gitignore` content:

```
node_modules/
.next/
out/
.expo/
dist/
.env
.env.local
.env*.local
.vercel/
coverage/
playwright-report/
test-results/
.DS_Store
*.log
.superpowers/
*.tsbuildinfo
next-env.d.ts
ios/
android/
*.orig.*
*.jks
*.p8
*.p12
*.key
*.mobileprovision

# Прототип V15 с встроенными фото без подтверждённых прав: только локальный референс
/index.html
```

- [ ] **Step 4: Корневой README**

Create `README.md`:

```markdown
# VIVIE WARDROBE

Монорепо проекта: лендинг, мобильное приложение и общая база Supabase.

| Папка | Что это |
| --- | --- |
| `apps/web` | Лендинг Next.js и waitlist (Vercel). См. `apps/web/README.md` |
| `apps/mobile` | Мобильное приложение Expo (iOS, Android) |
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
```

- [ ] **Step 5: Установить зависимости и прогнать тесты лендинга**

Run: `npm install && npm run web:test && npm -w apps/web run typecheck && npm -w apps/web run lint`
Expected: Vitest зелёный (все тесты лендинга), typecheck и lint без ошибок. Если `next.config.ts` падает на `Brand assets are missing`, выполнить `npm -w apps/web run brand`.

- [ ] **Step 6: Сборка лендинга**

Run: `npm run web:build`
Expected: `Compiled successfully`, маршруты `/`, `/privacy`, `/terms`, `/api/waitlist`.

- [ ] **Step 7: Переключить Root Directory в Vercel**

```bash
TOKEN=$(jq -r .token "$HOME/Library/Application Support/com.vercel.cli/auth.json")
curl -s -X PATCH 'https://api.vercel.com/v9/projects/prj_kuadomzt0kS9AQg7T6hN7uinbdR8?teamId=team_eQqDID6CaJyxBT0NVzMIPrkd' \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"rootDirectory":"apps/web"}' | jq '{rootDirectory, name}'
```

Expected: `{"rootDirectory": "apps/web", "name": "vivie-club"}`.

- [ ] **Step 8: Коммит и preview‑деплой**

```bash
git add -A
git commit -m "Монорепо: лендинг переехал в apps/web, workspaces npm, Root Directory Vercel

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
vercel deploy --yes 2>&1 | tail -3
```

Expected: ссылка на preview, статус `Ready`. Открыть ссылку: лендинг рендерится, `curl -I <preview>/api/waitlist` отвечает `405` или `400` (маршрут жив).

### Task 3: Миграция 0002_wardrobe и pgTAP‑тесты RLS

**Files:**
- Create: `supabase/config.toml` (через `supabase init`), `supabase/migrations/0002_wardrobe.sql`, `supabase/tests/wardrobe_rls.test.sql`, `supabase/seed.sql` (пустой)
- Keep: `supabase/migrations/0001_waitlist.sql`

**Interfaces:**
- Produces: таблицы `profiles`, `locations`, `items`, `item_images`, `snapshots`, `outfits`, `outfit_items`; bucket `wardrobe`; RPC `delete_my_account()`; триггер создания профиля.

- [ ] **Step 1: Инициализировать локальный проект**

```bash
supabase init
```

На вопросы про настройки VS Code / IntelliJ ответить `N`.

В `supabase/config.toml` найти секцию `[auth]` и установить:

```toml
[auth]
enable_anonymous_sign_ins = true
enable_manual_linking = true
```

Остальное не трогать. Создать пустой `supabase/seed.sql`.

- [ ] **Step 2: Написать pgTAP‑тест (падает, таблиц нет)**

Create `supabase/tests/wardrobe_rls.test.sql`:

```sql
begin;
select plan(14);

-- Два пользователя. Триггер on_auth_user_created создаст им профили.
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'a@example.test', '{}', '{}', now(), now()),
  ('22222222-2222-2222-2222-222222222222', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'b@example.test', '{}', '{}', now(), now());

select is((select count(*) from public.profiles where id in ('11111111-1111-1111-1111-111111111111','22222222-2222-2222-2222-222222222222')), 2::bigint, 'профили созданы триггером');

-- Пользователь A
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

insert into public.locations (id, name, kind) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Berlin apartment', 'wardrobe');
select is((select owner_id from public.locations where id = 'aaaaaaaa-0000-0000-0000-000000000001'), '11111111-1111-1111-1111-111111111111'::uuid, 'owner_id выставлен по умолчанию из auth.uid()');

select throws_ok(
  $$insert into public.locations (name, kind) values ('Berlin apartment', 'wardrobe')$$,
  '23505', null, 'повтор имени места у одного владельца отклонён');

insert into public.items (id, location_id, name, category) values ('aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', 'Black coat', 'outerwear');
insert into public.item_images (item_id, storage_path) values ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111/items/aaaaaaaa-0000-0000-0000-000000000002/1.jpg');
insert into public.snapshots (location_id, storage_path) values ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111/snapshots/1.jpg');
insert into public.outfits (id, name) values ('aaaaaaaa-0000-0000-0000-000000000003', 'Monday');
insert into public.outfit_items (outfit_id, item_id) values ('aaaaaaaa-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000002');

select is((select count(*) from public.items), 1::bigint, 'A видит свою вещь');
select is((select count(*) from public.profiles), 1::bigint, 'A видит только свой профиль');

-- Пользователь B
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

select is((select count(*) from public.locations), 0::bigint, 'B не видит места A');
select is((select count(*) from public.items), 0::bigint, 'B не видит вещи A');
select is((select count(*) from public.item_images), 0::bigint, 'B не видит картинки A');
select is((select count(*) from public.snapshots), 0::bigint, 'B не видит снимки A');
select is((select count(*) from public.outfit_items), 0::bigint, 'B не видит аутфиты A');

update public.items set name = 'Hacked' where id = 'aaaaaaaa-0000-0000-0000-000000000002';
delete from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000002';
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';
select is((select name from public.items where id = 'aaaaaaaa-0000-0000-0000-000000000002'), 'Black coat', 'update и delete от B не прошли');

set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';
insert into public.locations (name, kind) values ('Berlin apartment', 'wardrobe');
select is((select count(*) from public.locations), 1::bigint, 'B может создать место с тем же именем, что у A');

select throws_ok(
  $$insert into public.items (location_id, name, category) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Sneak', 'shoes')$$,
  '42501', null, 'B не может положить вещь в место A');

-- Storage: B не видит объект A
select is((select count(*) from storage.objects where bucket_id = 'wardrobe'), 0::bigint, 'B не видит объекты A в Storage (пусто, но политика select есть)');

select * from finish();
rollback;
```

- [ ] **Step 3: Запустить тест, убедиться, что падает**

Run: `supabase start && supabase test db`
Expected: ошибки `relation "public.locations" does not exist`.

- [ ] **Step 4: Написать миграцию**

Create `supabase/migrations/0002_wardrobe.sql`:

```sql
-- Гардероб: таблицы фазы 1, RLS по владельцу, приватный Storage, удаление аккаунта.

create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------- locations ----------
create table public.locations (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(name) between 1 and 60),
  kind text not null check (kind in ('wardrobe','suitcase','room','storage','other')),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, name)
);
create trigger locations_updated_at before update on public.locations for each row execute function public.set_updated_at();

-- ---------- profiles ----------
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  onboarding_completed_at timestamptz,
  current_location_id uuid references public.locations on delete set null,
  preferences jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ---------- snapshots ----------
create table public.snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  location_id uuid not null references public.locations on delete cascade,
  storage_path text not null unique,
  width int, height int,
  note text,
  created_at timestamptz not null default now()
);
create index snapshots_owner_location_idx on public.snapshots (owner_id, location_id);

-- ---------- items ----------
create table public.items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  location_id uuid references public.locations on delete set null,
  name text not null default '',
  category text not null check (category in ('tops','bottoms','dresses','outerwear','shoes','bags','accessories','other')),
  subcategory text,
  primary_color text,
  colors text[] not null default '{}',
  seasons text[] not null default '{}',
  material text,
  brand text,
  availability text not null default 'available' check (availability in ('available','packed','left_behind','unavailable')),
  source text not null default 'photo' check (source in ('photo','gallery','batch','snapshot','shopping','manual')),
  source_snapshot_id uuid references public.snapshots on delete set null,
  purchased_on date,
  notes text,
  tags text[] not null default '{}',
  favorite boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_owner_location_idx on public.items (owner_id, location_id);
create index items_owner_category_idx on public.items (owner_id, category);
create index items_owner_created_idx on public.items (owner_id, created_at desc);
create trigger items_updated_at before update on public.items for each row execute function public.set_updated_at();

-- ---------- item_images ----------
create table public.item_images (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.items on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  storage_path text not null unique,
  width int, height int,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index item_images_item_idx on public.item_images (item_id, sort_order);

-- ---------- outfits ----------
create table public.outfits (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null default '',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger outfits_updated_at before update on public.outfits for each row execute function public.set_updated_at();

create table public.outfit_items (
  outfit_id uuid not null references public.outfits on delete cascade,
  item_id uuid not null references public.items on delete cascade,
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  sort_order int not null default 0,
  primary key (outfit_id, item_id)
);

-- ---------- RLS ----------
alter table public.profiles enable row level security;
alter table public.locations enable row level security;
alter table public.snapshots enable row level security;
alter table public.items enable row level security;
alter table public.item_images enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;

create policy "profiles: own" on public.profiles for all to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "locations: own" on public.locations for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "snapshots: own" on public.snapshots for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "items: own" on public.items for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "item_images: own" on public.item_images for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "outfits: own" on public.outfits for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "outfit_items: own" on public.outfit_items for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- ---------- Ссылки только на свои строки ----------
-- Проверка внешнего ключа идёт с правами владельца таблицы и обходит RLS, поэтому
-- без этого триггера пользователь мог бы сослаться на чужое место, вещь или аутфит.
-- Функция security invoker: select внутри неё работает под RLS текущего пользователя,
-- чужая строка просто не находится, и мы отвечаем 42501.
create or replace function public.assert_same_owner() returns trigger
language plpgsql as $$
declare v_ok boolean;
begin
  if tg_table_name = 'items' then
    if new.location_id is not null then
      select (l.owner_id = new.owner_id) into v_ok from public.locations l where l.id = new.location_id;
      if not coalesce(v_ok, false) then raise exception 'location does not belong to you' using errcode = '42501'; end if;
    end if;
    if new.source_snapshot_id is not null then
      select (s.owner_id = new.owner_id) into v_ok from public.snapshots s where s.id = new.source_snapshot_id;
      if not coalesce(v_ok, false) then raise exception 'snapshot does not belong to you' using errcode = '42501'; end if;
    end if;
  elsif tg_table_name = 'snapshots' then
    select (l.owner_id = new.owner_id) into v_ok from public.locations l where l.id = new.location_id;
    if not coalesce(v_ok, false) then raise exception 'location does not belong to you' using errcode = '42501'; end if;
  elsif tg_table_name = 'item_images' then
    select (i.owner_id = new.owner_id) into v_ok from public.items i where i.id = new.item_id;
    if not coalesce(v_ok, false) then raise exception 'item does not belong to you' using errcode = '42501'; end if;
  elsif tg_table_name = 'outfit_items' then
    select (o.owner_id = new.owner_id) into v_ok from public.outfits o where o.id = new.outfit_id;
    if not coalesce(v_ok, false) then raise exception 'outfit does not belong to you' using errcode = '42501'; end if;
    select (i.owner_id = new.owner_id) into v_ok from public.items i where i.id = new.item_id;
    if not coalesce(v_ok, false) then raise exception 'item does not belong to you' using errcode = '42501'; end if;
  elsif tg_table_name = 'profiles' then
    if new.current_location_id is not null then
      select (l.owner_id = new.id) into v_ok from public.locations l where l.id = new.current_location_id;
      if not coalesce(v_ok, false) then raise exception 'location does not belong to you' using errcode = '42501'; end if;
    end if;
  end if;
  return new;
end $$;

create trigger items_same_owner before insert or update of location_id, source_snapshot_id, owner_id on public.items
  for each row execute function public.assert_same_owner();
create trigger snapshots_same_owner before insert or update of location_id, owner_id on public.snapshots
  for each row execute function public.assert_same_owner();
create trigger item_images_same_owner before insert or update of item_id, owner_id on public.item_images
  for each row execute function public.assert_same_owner();
create trigger outfit_items_same_owner before insert or update of outfit_id, item_id, owner_id on public.outfit_items
  for each row execute function public.assert_same_owner();
create trigger profiles_same_owner before insert or update of current_location_id on public.profiles
  for each row execute function public.assert_same_owner();

revoke all on all tables in schema public from anon;
grant select, insert, update, delete on public.profiles, public.locations, public.snapshots, public.items, public.item_images, public.outfits, public.outfit_items to authenticated;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wardrobe', 'wardrobe', false, 10485760, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "wardrobe: read own folder" on storage.objects for select to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe: write own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe: update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "wardrobe: delete own folder" on storage.objects for delete to authenticated
  using (bucket_id = 'wardrobe' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------- Удаление аккаунта ----------
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
```

- [ ] **Step 5: Прогнать миграции и тесты**

Run: `supabase db reset && supabase test db`
Expected: `0001` и `0002` применились, pgTAP: `All tests successful. 14 subtests passed`.

Тест «B не может положить вещь в место A» обязан получить именно `42501` от триггера `assert_same_owner`: проверка внешнего ключа в Postgres выполняется с правами владельца таблицы и обходит RLS, поэтому без триггера вставка прошла бы.

- [ ] **Step 6: Проверить, что waitlist лендинга не задет**

Run:
```bash
docker exec -i "$(docker ps -qf name=supabase_db_)" psql -U postgres -d postgres \
  -c "select created, position from waitlist_join('t@example.test','minimal','later','archive','minimal',now(),null,'manual',null,5000);"
```
Expected: строка с `created = t`.

- [ ] **Step 7: Коммит**

```bash
git add supabase
git commit -m "База: миграция гардероба 0002, RLS по владельцу, bucket wardrobe, pgTAP-тесты

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 4: Пакет packages/db: типы базы и доменные константы

**Files:**
- Create: `packages/db/package.json`, `packages/db/tsconfig.json`, `packages/db/src/index.ts`, `packages/db/src/domain.ts`, `packages/db/src/database.types.ts` (генерируется), `packages/db/src/domain.test.ts`

**Interfaces:**
- Produces: `CATEGORIES`, `LOCATION_KINDS`, `AVAILABILITY`, `ITEM_SOURCES` (readonly tuples), zod‑схемы `categorySchema`, `locationKindSchema`, `availabilitySchema`, `locationNameSchema`; типы `Category`, `LocationKind`, `Availability`, `ItemSource`, `Database`, `Tables<'items'>` и т. д.

- [ ] **Step 1: Манифест пакета**

Create `packages/db/package.json`:

```json
{
  "name": "@meowdrobe/db",
  "version": "0.0.0",
  "private": true,
  "type": "module",
  "main": "src/index.ts",
  "types": "src/index.ts",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc --noEmit"
  },
  "dependencies": { "zod": "^4.6.7" },
  "devDependencies": { "typescript": "^5", "vitest": "^5.0.5" }
}
```

Create `packages/db/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "types": []
  },
  "include": ["src"]
}
```

- [ ] **Step 2: Падающий тест констант**

Create `packages/db/src/domain.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { CATEGORIES, LOCATION_KINDS, AVAILABILITY, categorySchema, locationNameSchema } from './domain'

describe('domain constants', () => {
  it('lists the eight brief categories in order', () => {
    expect(CATEGORIES).toEqual(['tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'bags', 'accessories', 'other'])
  })
  it('lists location kinds and availability states from the migration', () => {
    expect(LOCATION_KINDS).toEqual(['wardrobe', 'suitcase', 'room', 'storage', 'other'])
    expect(AVAILABILITY).toEqual(['available', 'packed', 'left_behind', 'unavailable'])
  })
  it('rejects unknown category', () => {
    expect(categorySchema.safeParse('hats').success).toBe(false)
    expect(categorySchema.safeParse('shoes').success).toBe(true)
  })
  it('trims and bounds location names like the DB check (1..60)', () => {
    expect(locationNameSchema.parse('  Berlin apartment ')).toBe('Berlin apartment')
    expect(locationNameSchema.safeParse('   ').success).toBe(false)
    expect(locationNameSchema.safeParse('x'.repeat(61)).success).toBe(false)
  })
})
```

- [ ] **Step 3: Убедиться, что падает**

Run: `npm install && npm -w packages/db test`
Expected: FAIL, `Cannot find module './domain'`.

- [ ] **Step 4: Реализация**

Create `packages/db/src/domain.ts`:

```ts
import { z } from 'zod'

export const CATEGORIES = ['tops', 'bottoms', 'dresses', 'outerwear', 'shoes', 'bags', 'accessories', 'other'] as const
export const LOCATION_KINDS = ['wardrobe', 'suitcase', 'room', 'storage', 'other'] as const
export const AVAILABILITY = ['available', 'packed', 'left_behind', 'unavailable'] as const
export const ITEM_SOURCES = ['photo', 'gallery', 'batch', 'snapshot', 'shopping', 'manual'] as const

export type Category = (typeof CATEGORIES)[number]
export type LocationKind = (typeof LOCATION_KINDS)[number]
export type Availability = (typeof AVAILABILITY)[number]
export type ItemSource = (typeof ITEM_SOURCES)[number]

export const categorySchema = z.enum(CATEGORIES)
export const locationKindSchema = z.enum(LOCATION_KINDS)
export const availabilitySchema = z.enum(AVAILABILITY)
export const itemSourceSchema = z.enum(ITEM_SOURCES)

/** Совпадает с check (length(name) between 1 and 60) в миграции 0002. */
export const locationNameSchema = z.string().trim().min(1).max(60)

export const CATEGORY_LABELS: Record<Category, string> = {
  tops: 'Tops',
  bottoms: 'Bottoms',
  dresses: 'Dresses & one-piece',
  outerwear: 'Outerwear',
  shoes: 'Shoes',
  bags: 'Bags',
  accessories: 'Accessories',
  other: 'Other',
}

export const LOCATION_KIND_LABELS: Record<LocationKind, string> = {
  wardrobe: 'Wardrobe',
  suitcase: 'Suitcase',
  room: 'Room',
  storage: 'Storage',
  other: 'Other',
}

export const AVAILABILITY_LABELS: Record<Availability, string> = {
  available: 'Available',
  packed: 'Packed',
  left_behind: 'Left behind',
  unavailable: 'Temporarily unavailable',
}
```

Create `packages/db/src/index.ts`:

```ts
export * from './domain'
export type { Database, Tables, TablesInsert, TablesUpdate, Enums } from './database.types'
```

- [ ] **Step 5: Сгенерировать типы базы**

Run: `npm run db:types && head -5 packages/db/src/database.types.ts`
Expected: файл начинается с `export type Json =`. Файл коммитится.

- [ ] **Step 6: Тесты и typecheck**

Run: `npm -w packages/db test && npm -w packages/db run typecheck`
Expected: 4 теста PASS, typecheck без ошибок.

- [ ] **Step 7: Коммит**

```bash
git add packages/db package-lock.json
git commit -m "Пакет @meowdrobe/db: типы Supabase и доменные константы гардероба

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 5: Каркас Expo SDK 58 в apps/mobile

**Files:**
- Create: `apps/mobile/` через `create-expo-app`, затем очистка шаблона
- Modify: `apps/mobile/package.json`, `apps/mobile/app.json`, `apps/mobile/tsconfig.json`
- Create: `apps/mobile/.env.example`, `apps/mobile/__tests__/smoke-test.tsx`, `apps/mobile/app/_layout.tsx`, `apps/mobile/app/index.tsx`

- [ ] **Step 1: Создать проект**

```bash
cd apps && npx create-expo-app@latest mobile --template default@sdk-58 --no-install && cd ..
```

Expected: папка `apps/mobile` с `app.json`, `package.json`, `app/`.

- [ ] **Step 2: Очистить шаблон**

```bash
cd apps/mobile
rm -rf app components constants hooks scripts assets/images/*.png
mkdir -p app src/theme src/ui src/data src/lib src/features assets/cat __tests__
cd ../..
```

- [ ] **Step 3: package.json приложения**

Replace `apps/mobile/package.json` (версии зависимостей заполнит `expo install` на следующем шаге, поэтому здесь только списки):

```json
{
  "name": "@meowdrobe/mobile",
  "main": "expo-router/entry",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "start": "expo start",
    "ios": "expo run:ios",
    "android": "expo run:android",
    "test": "jest",
    "test:watch": "jest --watchAll",
    "typecheck": "tsc --noEmit",
    "lint": "expo lint",
    "doctor": "npx expo-doctor"
  },
  "jest": {
    "preset": "jest-expo",
    "moduleNameMapper": {
      "^@/(.*)$": "<rootDir>/src/$1",
      "^@app/(.*)$": "<rootDir>/app/$1"
    },
    "transformIgnorePatterns": [
      "node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@sentry/react-native|native-base|react-native-svg)"
    ]
  },
  "dependencies": { "@meowdrobe/db": "*" },
  "devDependencies": {}
}
```

- [ ] **Step 4: Установить зависимости совместимых версий**

```bash
cd apps/mobile
npx expo install expo expo-router expo-constants expo-linking expo-status-bar expo-splash-screen expo-font expo-system-ui \
  react react-native react-native-safe-area-context react-native-screens react-native-reanimated react-native-gesture-handler \
  @expo/vector-icons expo-secure-store @react-native-async-storage/async-storage expo-image \
  @expo-google-fonts/instrument-serif @expo-google-fonts/space-grotesk @expo-google-fonts/ibm-plex-mono
npx expo install @supabase/supabase-js aes-js react-native-get-random-values @tanstack/react-query zod
npx expo install jest-expo jest @types/jest @testing-library/react-native typescript @types/react --dev
npm install -D @types/aes-js
cd ../..
npm install
```

Expected: `apps/mobile/package.json` заполнен версиями, установка без `ERESOLVE`.

- [ ] **Step 5: app.json**

Replace `apps/mobile/app.json`:

```json
{
  "expo": {
    "name": "Wardrobe",
    "slug": "vivie-wardrobe",
    "version": "0.1.0",
    "scheme": "viviewardrobe",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "userInterfaceStyle": "light",
    "newArchEnabled": true,
    "splash": { "backgroundColor": "#FAF9F7" },
    "ios": {
      "bundleIdentifier": "club.vivie.wardrobe",
      "supportsTablet": false,
      "infoPlist": {
        "NSCameraUsageDescription": "Take photos of your clothes to add them to your wardrobe.",
        "NSPhotoLibraryUsageDescription": "Choose photos of your clothes to add them to your wardrobe."
      }
    },
    "android": {
      "package": "club.vivie.wardrobe",
      "adaptiveIcon": { "foregroundImage": "./assets/icon.png", "backgroundColor": "#FAF9F7" },
      "edgeToEdgeEnabled": true
    },
    "plugins": [
      "expo-router",
      "expo-secure-store",
      ["expo-splash-screen", { "backgroundColor": "#FAF9F7", "imageWidth": 160 }],
      "expo-font"
    ],
    "experiments": { "typedRoutes": true }
  }
}
```

Скопировать иконку: `cp apps/web/public/brand/logo-square.png apps/mobile/assets/icon.png` (временная иконка, бренд‑лого лендинга).

- [ ] **Step 6: tsconfig и env**

Replace `apps/mobile/tsconfig.json`:

```json
{
  "extends": "expo/tsconfig.base",
  "compilerOptions": {
    "strict": true,
    "types": ["jest"],
    "paths": { "@/*": ["./src/*"], "@app/*": ["./app/*"] }
  },
  "include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"]
}
```

Create `apps/mobile/.env.example`:

```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
# purple (default) | paper
EXPO_PUBLIC_THEME=purple
```

- [ ] **Step 7: Минимальный layout и smoke‑тест**

Create `apps/mobile/app/_layout.tsx`:

```tsx
import { Stack } from 'expo-router'

export default function RootLayout() {
  return <Stack screenOptions={{ headerShown: false }} />
}
```

Create `apps/mobile/app/index.tsx`:

```tsx
import { Text, View } from 'react-native'

export default function Index() {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>Wardrobe</Text>
    </View>
  )
}
```

Create `apps/mobile/__tests__/smoke-test.tsx`:

```tsx
import { render, screen } from '@testing-library/react-native'
import Index from '@app/index'

test('renders the app name', async () => {
  await render(<Index />)
  expect(screen.getByText('Wardrobe')).toBeOnTheScreen()
})
```

- [ ] **Step 8: Проверки**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck && cd apps/mobile && npx expo-doctor; cd ../..`
Expected: 1 тест PASS, typecheck чистый, expo-doctor без красных пунктов. Разные версии `react` у `apps/web` (19.3) и `apps/mobile` нормальны: npm кладёт версию приложения во вложенный `apps/mobile/node_modules/react`, и Metro берёт её первой. Проблема только если doctor находит две копии `react` или `react-native` внутри самого `apps/mobile`: тогда `rm -rf node_modules apps/*/node_modules package-lock.json && npm install` и повторить проверку.

- [ ] **Step 9: Запуск на симуляторе iOS**

Run: `cd apps/mobile && npx expo run:ios; cd ../..`
Expected: симулятор открывается, на экране текст «Wardrobe». (Первый запуск собирает нативный проект несколько минут; папка `ios/` в gitignore.)

- [ ] **Step 10: Коммит**

```bash
git add apps/mobile package-lock.json
git commit -m "Приложение: каркас Expo SDK 58 с expo-router, Jest и typed routes

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 6: Тема и базовые UI‑компоненты

**Files:**
- Create: `apps/mobile/src/theme/tokens.ts`, `apps/mobile/src/theme/ThemeProvider.tsx`, `apps/mobile/src/theme/fonts.ts`, `apps/mobile/src/ui/Text.tsx`, `apps/mobile/src/ui/Button.tsx`, `apps/mobile/src/ui/Card.tsx`, `apps/mobile/src/ui/EmptyState.tsx`, `apps/mobile/src/ui/Screen.tsx`
- Test: `apps/mobile/__tests__/theme-test.tsx`, `apps/mobile/__tests__/button-test.tsx`

**Interfaces:**
- Produces: `resolveThemeName(raw: string | undefined): ThemeName`, `themes: Record<ThemeName, Theme>`, `useTheme(): Theme`, `ThemeProvider`, компоненты `Text` (variant `display | title | body | secondary | label`), `Button` (variant `primary | secondary | ghost`, props `label`, `onPress`, `loading?`, `disabled?`), `Card`, `EmptyState` (`title`, `description?`, `action?: { label; onPress }`, `illustration?`), `Screen` (safe area + фон).

- [ ] **Step 1: Падающие тесты**

Create `apps/mobile/__tests__/theme-test.tsx`:

```tsx
import { resolveThemeName, themes } from '@/theme/tokens'

describe('resolveThemeName', () => {
  it('defaults to purple', () => {
    expect(resolveThemeName(undefined)).toBe('purple')
    expect(resolveThemeName('')).toBe('purple')
  })
  it('accepts paper', () => {
    expect(resolveThemeName('paper')).toBe('paper')
  })
  it('falls back to purple on unknown values', () => {
    expect(resolveThemeName('banana')).toBe('purple')
  })
})

describe('themes', () => {
  it('purple uses the brief colours', () => {
    expect(themes.purple.colors.primary).toBe('#7654B4')
    expect(themes.purple.colors.background).toBe('#FAF9F7')
  })
  it('paper uses the landing colours', () => {
    expect(themes.paper.colors.primary).toBe('#111111')
    expect(themes.paper.colors.accent).toBe('#ff4f91')
  })
  it('keeps body text at 16 and labels at 12 or more', () => {
    for (const t of Object.values(themes)) {
      expect(t.typography.body.fontSize).toBe(16)
      expect(t.typography.label.fontSize).toBeGreaterThanOrEqual(12)
    }
  })
})
```

Create `apps/mobile/__tests__/button-test.tsx`:

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'

const wrap = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>)

test('calls onPress and exposes an accessible label', async () => {
  const onPress = jest.fn()
  await wrap(<Button label="Add clothes" onPress={onPress} />)
  fireEvent.press(screen.getByRole('button', { name: 'Add clothes' }))
  expect(onPress).toHaveBeenCalledTimes(1)
})

test('does not call onPress while loading and shows busy state', async () => {
  const onPress = jest.fn()
  await wrap(<Button label="Save" onPress={onPress} loading />)
  const btn = screen.getByRole('button', { name: 'Save' })
  fireEvent.press(btn)
  expect(onPress).not.toHaveBeenCalled()
  expect(btn).toHaveAccessibilityState({ busy: true, disabled: true })
})

test('has a touch target of at least 48', async () => {
  await wrap(<Button label="Go" onPress={() => {}} />)
  const btn = screen.getByRole('button', { name: 'Go' })
  expect(btn).toHaveStyle({ minHeight: 48 })
})
```

- [ ] **Step 2: Убедиться, что падают**

Run: `npm run mobile:test`
Expected: FAIL, модули `@/theme/tokens`, `@/theme/ThemeProvider`, `@/ui/Button` не найдены.

- [ ] **Step 3: Токены**

Create `apps/mobile/src/theme/tokens.ts`:

```ts
export type ThemeName = 'purple' | 'paper'

export interface ThemeColors {
  primary: string
  primaryStrong: string
  primarySoft: string
  onPrimary: string
  background: string
  surface: string
  text: string
  textSecondary: string
  border: string
  danger: string
  accent: string
}

export interface TypeStyle {
  fontFamily: string
  fontSize: number
  lineHeight: number
  letterSpacing?: number
  textTransform?: 'uppercase' | 'none'
}

export interface Theme {
  name: ThemeName
  colors: ThemeColors
  radius: { card: number; chip: number; field: number }
  spacing: (n: number) => number
  typography: {
    display: TypeStyle
    title: TypeStyle
    body: TypeStyle
    secondary: TypeStyle
    label: TypeStyle
  }
  touchTarget: number
}

export const FONT = {
  display: 'InstrumentSerif_400Regular',
  ui: 'SpaceGrotesk_400Regular',
  uiMedium: 'SpaceGrotesk_500Medium',
  uiSemibold: 'SpaceGrotesk_600SemiBold',
  mono: 'IBMPlexMono_500Medium',
} as const

const typography: Theme['typography'] = {
  display: { fontFamily: FONT.display, fontSize: 34, lineHeight: 36, letterSpacing: -0.5 },
  title: { fontFamily: FONT.uiSemibold, fontSize: 20, lineHeight: 26 },
  body: { fontFamily: FONT.ui, fontSize: 16, lineHeight: 22 },
  secondary: { fontFamily: FONT.ui, fontSize: 14, lineHeight: 20 },
  label: { fontFamily: FONT.mono, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, textTransform: 'uppercase' },
}

const spacing = (n: number) => n * 4

export const themes: Record<ThemeName, Theme> = {
  purple: {
    name: 'purple',
    colors: {
      primary: '#7654B4',
      primaryStrong: '#49316E',
      primarySoft: '#EEE8F8',
      onPrimary: '#FFFFFF',
      background: '#FAF9F7',
      surface: '#FFFFFF',
      text: '#242126',
      textSecondary: '#77717A',
      border: '#E8E4EA',
      danger: '#B4323A',
      accent: '#7654B4',
    },
    radius: { card: 12, chip: 999, field: 12 },
    spacing,
    typography,
    touchTarget: 48,
  },
  paper: {
    name: 'paper',
    colors: {
      primary: '#111111',
      primaryStrong: '#111111',
      primarySoft: '#f3efe9',
      onPrimary: '#FFFFFF',
      background: '#f7f7f4',
      surface: '#ffffff',
      text: '#111111',
      textSecondary: 'rgba(17,17,17,0.6)',
      border: 'rgba(17,17,17,0.22)',
      danger: '#7a1028',
      accent: '#ff4f91',
    },
    radius: { card: 0, chip: 999, field: 0 },
    spacing,
    typography,
    touchTarget: 48,
  },
}

export function resolveThemeName(raw: string | undefined): ThemeName {
  return raw === 'paper' ? 'paper' : 'purple'
}
```

- [ ] **Step 4: Провайдер и шрифты**

Create `apps/mobile/src/theme/fonts.ts`:

```ts
import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif'
import { SpaceGrotesk_400Regular, SpaceGrotesk_500Medium, SpaceGrotesk_600SemiBold } from '@expo-google-fonts/space-grotesk'
import { IBMPlexMono_500Medium } from '@expo-google-fonts/ibm-plex-mono'

export const fontAssets = {
  InstrumentSerif_400Regular,
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_600SemiBold,
  IBMPlexMono_500Medium,
}
```

Create `apps/mobile/src/theme/ThemeProvider.tsx`:

```tsx
import { createContext, useContext, type PropsWithChildren } from 'react'
import { resolveThemeName, themes, type Theme } from './tokens'

const ThemeContext = createContext<Theme>(themes.purple)

export function ThemeProvider({ children, name }: PropsWithChildren<{ name?: string }>) {
  const theme = themes[resolveThemeName(name ?? process.env.EXPO_PUBLIC_THEME)]
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
}

export function useTheme(): Theme {
  return useContext(ThemeContext)
}
```

- [ ] **Step 5: Компоненты**

Create `apps/mobile/src/ui/Text.tsx`:

```tsx
import { Text as RNText, type TextProps } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'

type Variant = 'display' | 'title' | 'body' | 'secondary' | 'label'

export function Text({ variant = 'body', style, ...rest }: TextProps & { variant?: Variant }) {
  const t = useTheme()
  const color = variant === 'secondary' || variant === 'label' ? t.colors.textSecondary : t.colors.text
  return <RNText allowFontScaling maxFontSizeMultiplier={1.6} style={[t.typography[variant], { color }, style]} {...rest} />
}
```

Create `apps/mobile/src/ui/Button.tsx`:

```tsx
import { ActivityIndicator, Pressable, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Text } from './Text'

type Variant = 'primary' | 'secondary' | 'ghost'

export interface ButtonProps {
  label: string
  onPress: () => void
  variant?: Variant
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  testID?: string
}

export function Button({ label, onPress, variant = 'primary', loading = false, disabled = false, style, testID }: ButtonProps) {
  const t = useTheme()
  const inactive = disabled || loading
  const bg = variant === 'primary' ? t.colors.primary : variant === 'secondary' ? t.colors.primarySoft : 'transparent'
  const fg = variant === 'primary' ? t.colors.onPrimary : t.colors.primaryStrong
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      testID={testID}
      style={({ pressed }) => [
        {
          minHeight: t.touchTarget,
          paddingHorizontal: t.spacing(5),
          borderRadius: t.radius.field,
          backgroundColor: bg,
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: t.colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          opacity: inactive ? 0.6 : pressed ? 0.85 : 1,
        },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text variant="body" style={{ color: fg, fontFamily: t.typography.title.fontFamily }}>{label}</Text>}
    </Pressable>
  )
}
```

Create `apps/mobile/src/ui/Card.tsx`:

```tsx
import { View, type ViewProps } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'

export function Card({ style, ...rest }: ViewProps) {
  const t = useTheme()
  return (
    <View
      style={[{ backgroundColor: t.colors.surface, borderRadius: t.radius.card, borderWidth: 1, borderColor: t.colors.border, padding: t.spacing(4) }, style]}
      {...rest}
    />
  )
}
```

Create `apps/mobile/src/ui/EmptyState.tsx`:

```tsx
import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from './Button'
import { Text } from './Text'

export interface EmptyStateProps {
  title: string
  description?: string
  action?: { label: string; onPress: () => void }
  illustration?: ReactNode
}

export function EmptyState({ title, description, action, illustration }: EmptyStateProps) {
  const t = useTheme()
  return (
    <View style={{ alignItems: 'center', padding: t.spacing(6), gap: t.spacing(3) }}>
      {illustration}
      <Text variant="title" style={{ textAlign: 'center' }}>{title}</Text>
      {description ? <Text variant="secondary" style={{ textAlign: 'center' }}>{description}</Text> : null}
      {action ? <Button label={action.label} onPress={action.onPress} style={{ marginTop: t.spacing(2), alignSelf: 'stretch' }} /> : null}
    </View>
  )
}
```

Create `apps/mobile/src/ui/Screen.tsx`:

```tsx
import type { PropsWithChildren } from 'react'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTheme } from '@/theme/ThemeProvider'

export function Screen({ children, scroll = true }: PropsWithChildren<{ scroll?: boolean }>) {
  const t = useTheme()
  const insets = useSafeAreaInsets()
  const base = { flex: 1, backgroundColor: t.colors.background }
  const pad = { paddingTop: insets.top + t.spacing(2), paddingHorizontal: t.spacing(4), paddingBottom: t.spacing(6) }
  if (!scroll) return <View style={[base, pad]}>{children}</View>
  return (
    <ScrollView style={base} contentContainerStyle={pad} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  )
}
```

- [ ] **Step 6: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: тесты theme (6) и button (3) PASS, smoke PASS, typecheck чистый.

- [ ] **Step 7: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: темы purple и paper, шрифты, базовые компоненты Text, Button, Card, EmptyState, Screen

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 7: Клиент Supabase, env и анонимная сессия

**Files:**
- Create: `apps/mobile/src/data/env.ts`, `apps/mobile/src/data/secure-storage.ts`, `apps/mobile/src/data/supabase.ts`, `apps/mobile/src/data/auth.ts`, `apps/mobile/src/features/auth/AuthProvider.tsx`, `apps/mobile/src/features/auth/AuthGate.tsx`
- Test: `apps/mobile/__tests__/env-test.ts`, `apps/mobile/__tests__/auth-provider-test.tsx`

**Interfaces:**
- Consumes: `ThemeProvider`, `Button`, `Text`, `Screen` из Task 6.
- Produces: `parseMobileEnv(source): MobileEnv`, `supabase` (типизированный `SupabaseClient<Database>`), `ensureSession(client): Promise<Session>`, `AuthProvider`, `useAuth(): { session: Session | null; status: 'loading' | 'ready' | 'error'; error: string | null; retry(): void }`, `AuthGate` (показывает загрузку / ошибку с Retry / детей).

- [ ] **Step 1: Падающий тест env**

Create `apps/mobile/__tests__/env-test.ts`:

```ts
import { parseMobileEnv } from '@/data/env'

test('parses url and key', () => {
  const env = parseMobileEnv({ EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' })
  expect(env.supabaseUrl).toBe('http://127.0.0.1:54321')
  expect(env.supabaseKey).toBe('sb_publishable_x')
})

test('fails loudly when the key is missing', () => {
  expect(() => parseMobileEnv({ EXPO_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321' })).toThrow(/EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY/)
})

test('refuses a service role key in the app', () => {
  expect(() => parseMobileEnv({ EXPO_PUBLIC_SUPABASE_URL: 'http://x', EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' })).toThrow(/secret/i)
})
```

- [ ] **Step 2: Падающий тест AuthProvider**

Create `apps/mobile/__tests__/auth-provider-test.tsx`:

```tsx
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { Text } from 'react-native'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider'
import { AuthGate } from '@/features/auth/AuthGate'

type Listener = (event: string, session: unknown) => void

function fakeClient(over: Partial<{ getSession: jest.Mock; signInAnonymously: jest.Mock }> = {}) {
  const listeners: Listener[] = []
  const auth = {
    getSession: over.getSession ?? jest.fn().mockResolvedValue({ data: { session: null }, error: null }),
    signInAnonymously: over.signInAnonymously ?? jest.fn().mockResolvedValue({ data: { session: { user: { id: 'anon-1' } } }, error: null }),
    onAuthStateChange: jest.fn((cb: Listener) => {
      listeners.push(cb)
      return { data: { subscription: { unsubscribe: jest.fn() } } }
    }),
    startAutoRefresh: jest.fn(),
    stopAutoRefresh: jest.fn(),
  }
  return { client: { auth } as never, auth, emit: (s: unknown) => listeners.forEach((l) => l('SIGNED_IN', s)) }
}

function Probe() {
  const { session, status } = useAuth()
  return <Text>{`${status}:${session?.user.id ?? 'none'}`}</Text>
}

const mount = (client: never) =>
  render(
    <ThemeProvider>
      <AuthProvider client={client}>
        <AuthGate>
          <Probe />
        </AuthGate>
      </AuthProvider>
    </ThemeProvider>,
  )

test('creates an anonymous session when none is stored', async () => {
  const { client, auth } = fakeClient()
  await mount(client)
  await waitFor(() => expect(screen.getByText('ready:anon-1')).toBeOnTheScreen())
  expect(auth.signInAnonymously).toHaveBeenCalledTimes(1)
})

test('reuses a stored session without signing in again', async () => {
  const { client, auth } = fakeClient({
    getSession: jest.fn().mockResolvedValue({ data: { session: { user: { id: 'stored-9' } } }, error: null }),
  })
  await mount(client)
  await waitFor(() => expect(screen.getByText('ready:stored-9')).toBeOnTheScreen())
  expect(auth.signInAnonymously).not.toHaveBeenCalled()
})

test('shows an error with Retry when sign-in fails, then recovers', async () => {
  const signIn = jest
    .fn()
    .mockResolvedValueOnce({ data: { session: null }, error: { message: 'Network request failed' } })
    .mockResolvedValueOnce({ data: { session: { user: { id: 'anon-2' } } }, error: null })
  const { client } = fakeClient({ signInAnonymously: signIn })
  await mount(client)
  await waitFor(() => expect(screen.getByText(/Network request failed/)).toBeOnTheScreen())
  await act(async () => {
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }))
  })
  await waitFor(() => expect(screen.getByText('ready:anon-2')).toBeOnTheScreen())
})
```

- [ ] **Step 3: Убедиться, что падают**

Run: `npm run mobile:test`
Expected: FAIL на отсутствующих модулях `@/data/env`, `@/features/auth/*`.

- [ ] **Step 4: env**

Create `apps/mobile/src/data/env.ts`:

```ts
import { z } from 'zod'

const schema = z.object({
  EXPO_PUBLIC_SUPABASE_URL: z.string().url(),
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
})

export interface MobileEnv {
  supabaseUrl: string
  supabaseKey: string
}

export function parseMobileEnv(source: Record<string, string | undefined>): MobileEnv {
  const parsed = schema.safeParse(source)
  if (!parsed.success) {
    throw new Error(`Invalid app env: ${parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`)
  }
  const key = parsed.data.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY
  if (key.startsWith('sb_secret_') || key.includes('service_role')) {
    throw new Error('A secret / service role key must never be shipped in the app. Use the publishable key.')
  }
  return { supabaseUrl: parsed.data.EXPO_PUBLIC_SUPABASE_URL, supabaseKey: key }
}
```

Чтение `process.env` вынесено в отдельный модуль, чтобы тесты импортировали чистую функцию и не требовали переменных окружения:

Create `apps/mobile/src/data/env.runtime.ts`:

```ts
import { parseMobileEnv, type MobileEnv } from './env'

export const env: MobileEnv = parseMobileEnv({
  EXPO_PUBLIC_SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
})
```

- [ ] **Step 5: Хранилище сессии (официальный LargeSecureStore)**

Create `apps/mobile/src/data/secure-storage.ts`:

```ts
import 'react-native-get-random-values'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SecureStore from 'expo-secure-store'
import * as aesjs from 'aes-js'

// Keychain/Keystore ограничены ~2 КБ, сессия Supabase больше. Ключ AES лежит в SecureStore,
// зашифрованное значение в AsyncStorage. Схема из документации Supabase для Expo.
export class LargeSecureStore {
  private async encrypt(key: string, value: string) {
    const encryptionKey = crypto.getRandomValues(new Uint8Array(256 / 8))
    const cipher = new aesjs.ModeOfOperation.ctr(encryptionKey, new aesjs.Counter(1))
    const encryptedBytes = cipher.encrypt(aesjs.utils.utf8.toBytes(value))
    await SecureStore.setItemAsync(key, aesjs.utils.hex.fromBytes(encryptionKey), { keychainAccessible: SecureStore.WHEN_UNLOCKED })
    return aesjs.utils.hex.fromBytes(encryptedBytes)
  }

  private async decrypt(key: string, value: string) {
    const encryptionKeyHex = await SecureStore.getItemAsync(key)
    if (!encryptionKeyHex) return null
    const cipher = new aesjs.ModeOfOperation.ctr(aesjs.utils.hex.toBytes(encryptionKeyHex), new aesjs.Counter(1))
    const decryptedBytes = cipher.decrypt(aesjs.utils.hex.toBytes(value))
    return aesjs.utils.utf8.fromBytes(decryptedBytes)
  }

  async getItem(key: string) {
    const encrypted = await AsyncStorage.getItem(key)
    if (!encrypted) return null
    return this.decrypt(key, encrypted)
  }

  async removeItem(key: string) {
    await AsyncStorage.removeItem(key)
    await SecureStore.deleteItemAsync(key)
  }

  async setItem(key: string, value: string) {
    const encrypted = await this.encrypt(key, value)
    await AsyncStorage.setItem(key, encrypted)
  }
}
```

- [ ] **Step 6: Клиент и ensureSession**

Create `apps/mobile/src/data/supabase.ts`:

```ts
import { createClient, processLock } from '@supabase/supabase-js'
import { AppState } from 'react-native'
import type { Database } from '@meowdrobe/db'
import { env } from './env.runtime'
import { LargeSecureStore } from './secure-storage'

export const supabase = createClient<Database>(env.supabaseUrl, env.supabaseKey, {
  auth: {
    storage: new LargeSecureStore(),
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    lock: processLock,
  },
})

// Обновляем токен только пока приложение на переднем плане (рекомендация Supabase для RN).
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh()
  else supabase.auth.stopAutoRefresh()
})
```

Create `apps/mobile/src/data/auth.ts`:

```ts
import type { Session, SupabaseClient } from '@supabase/supabase-js'

export type AuthClient = Pick<SupabaseClient['auth'], 'getSession' | 'signInAnonymously' | 'onAuthStateChange'>

/** Возвращает сохранённую сессию или создаёт анонимную. Бросает Error с текстом Supabase. */
export async function ensureSession(auth: AuthClient): Promise<Session> {
  const { data, error } = await auth.getSession()
  if (error) throw new Error(error.message)
  if (data.session) return data.session
  const anon = await auth.signInAnonymously()
  if (anon.error) throw new Error(anon.error.message)
  if (!anon.data.session) throw new Error('Anonymous sign-in returned no session')
  return anon.data.session
}
```

- [ ] **Step 7: AuthProvider и AuthGate**

Create `apps/mobile/src/features/auth/AuthProvider.tsx`:

```tsx
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type PropsWithChildren } from 'react'
import { ensureSession } from '@/data/auth'

export type AuthStatus = 'loading' | 'ready' | 'error'

export interface AuthState {
  session: Session | null
  status: AuthStatus
  error: string | null
  retry: () => void
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children, client }: PropsWithChildren<{ client: Pick<SupabaseClient, 'auth'> }>) {
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState<AuthStatus>('loading')
  const [error, setError] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    setStatus('loading')
    setError(null)
    ensureSession(client.auth)
      .then((s) => {
        if (cancelled) return
        setSession(s)
        setStatus('ready')
      })
      .catch((e: unknown) => {
        if (cancelled) return
        setError(e instanceof Error ? e.message : String(e))
        setStatus('error')
      })
    return () => {
      cancelled = true
    }
  }, [client, attempt])

  useEffect(() => {
    const { data } = client.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [client])

  const retry = useCallback(() => setAttempt((n) => n + 1), [])
  const value = useMemo<AuthState>(() => ({ session, status, error, retry }), [session, status, error, retry])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
```

Create `apps/mobile/src/features/auth/AuthGate.tsx`:

```tsx
import type { PropsWithChildren } from 'react'
import { ActivityIndicator, View } from 'react-native'
import { useTheme } from '@/theme/ThemeProvider'
import { Button } from '@/ui/Button'
import { Text } from '@/ui/Text'
import { useAuth } from './AuthProvider'

export function AuthGate({ children }: PropsWithChildren) {
  const t = useTheme()
  const { status, error, retry } = useAuth()
  if (status === 'ready') return <>{children}</>
  return (
    <View style={{ flex: 1, backgroundColor: t.colors.background, alignItems: 'center', justifyContent: 'center', padding: t.spacing(6), gap: t.spacing(4) }}>
      {status === 'loading' ? (
        <ActivityIndicator color={t.colors.primary} accessibilityLabel="Loading" />
      ) : (
        <>
          <Text variant="title" style={{ textAlign: 'center' }}>Couldn't connect</Text>
          <Text variant="secondary" style={{ textAlign: 'center' }}>{error}</Text>
          <Button label="Retry" onPress={retry} />
        </>
      )}
    </View>
  )
}
```

- [ ] **Step 8: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: env (3) и auth-provider (3) PASS, остальные без регрессий, typecheck чистый.

- [ ] **Step 9: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: клиент Supabase с защищённым хранилищем сессии, анонимный вход, AuthGate с повтором

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 8: Корневой layout, пять табов и заглушки

**Files:**
- Modify: `apps/mobile/app/_layout.tsx`
- Delete: `apps/mobile/app/index.tsx`, `apps/mobile/__tests__/smoke-test.tsx`
- Create: `apps/mobile/app/(tabs)/_layout.tsx`, `apps/mobile/app/(tabs)/index.tsx`, `apps/mobile/app/(tabs)/closet/_layout.tsx`, `apps/mobile/app/(tabs)/closet/index.tsx`, `apps/mobile/app/(tabs)/plan/_layout.tsx`, `apps/mobile/app/(tabs)/plan/index.tsx`, `apps/mobile/app/(tabs)/style/index.tsx`, `apps/mobile/app/(tabs)/friends/index.tsx`, `apps/mobile/app/settings.tsx`, `apps/mobile/src/ui/ComingSoon.tsx`, `apps/mobile/src/features/home/HomeScreen.tsx`, `apps/mobile/src/features/closet/ClosetScreen.tsx`, `apps/mobile/src/data/query-client.ts`
- Test: `apps/mobile/__tests__/tabs-test.tsx`

**Interfaces:**
- Consumes: `ThemeProvider`, `useTheme`, `Screen`, `Text`, `EmptyState`, `AuthProvider`, `AuthGate`, `supabase`.
- Produces: маршруты `/(tabs)`, `/(tabs)/closet`, `/(tabs)/plan`, `/(tabs)/style`, `/(tabs)/friends`, `/settings`; компоненты `HomeScreen`, `ClosetScreen` (пока пустые состояния, план 2 заменит их содержимое); `queryClient`.

- [ ] **Step 1: Падающий тест табов**

Create `apps/mobile/__tests__/tabs-test.tsx`:

```tsx
import { renderRouter, screen } from 'expo-router/testing-library'
import { ThemeProvider } from '@/theme/ThemeProvider'
import TabsLayout from '@app/(tabs)/_layout'
import Home from '@app/(tabs)/index'
import Closet from '@app/(tabs)/closet/index'
import Plan from '@app/(tabs)/plan/index'
import Style from '@app/(tabs)/style/index'
import Friends from '@app/(tabs)/friends/index'

const wrapper = ({ children }: { children: React.ReactNode }) => <ThemeProvider>{children}</ThemeProvider>

const routes = {
  '(tabs)/_layout': TabsLayout,
  '(tabs)/index': Home,
  '(tabs)/closet/index': Closet,
  '(tabs)/plan/index': Plan,
  '(tabs)/style/index': Style,
  '(tabs)/friends/index': Friends,
}

test('shows the five tabs with visible labels', async () => {
  await renderRouter(routes, { initialUrl: '/', wrapper })
  for (const label of ['Home', 'Closet', 'Plan', 'Style', 'Friends']) {
    expect(screen.getByLabelText(label)).toBeOnTheScreen()
  }
})

test('home shows the empty wardrobe copy from the brief', async () => {
  await renderRouter(routes, { initialUrl: '/', wrapper })
  expect(screen.getByText('Your wardrobe is empty.')).toBeOnTheScreen()
  expect(screen.getByText('Add a few items to get started.')).toBeOnTheScreen()
  expect(screen.getByRole('button', { name: 'Add clothes' })).toBeOnTheScreen()
})

test('placeholder tabs do not pretend to have data', async () => {
  await renderRouter(routes, { initialUrl: '/style', wrapper })
  expect(screen.getByText(/isn't ready yet/)).toBeOnTheScreen()
  expect(screen.queryByText('Add clothes')).toBeNull()
  expect(screen.queryByText(/outfit for today/i)).toBeNull()
})
```

- [ ] **Step 2: Убедиться, что падает**

Run: `npm run mobile:test`
Expected: FAIL, маршруты не найдены.

- [ ] **Step 3: Query client и ComingSoon**

Create `apps/mobile/src/data/query-client.ts`:

```ts
import { QueryClient } from '@tanstack/react-query'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
})
```

Create `apps/mobile/src/ui/ComingSoon.tsx`:

```tsx
import { Screen } from './Screen'
import { Text } from './Text'
import { useTheme } from '@/theme/ThemeProvider'
import { View } from 'react-native'

export function ComingSoon({ title, description }: { title: string; description: string }) {
  const t = useTheme()
  return (
    <Screen>
      <Text variant="display">{title}</Text>
      <View style={{ marginTop: t.spacing(4), gap: t.spacing(2) }}>
        <Text variant="body">This section isn't ready yet.</Text>
        <Text variant="secondary">{description}</Text>
      </View>
    </Screen>
  )
}
```

- [ ] **Step 4: Экраны Home и Closet (пустые состояния)**

Create `apps/mobile/src/features/home/HomeScreen.tsx`:

```tsx
import { useRouter } from 'expo-router'
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { EmptyState } from '@/ui/EmptyState'
import { useTheme } from '@/theme/ThemeProvider'
import { View } from 'react-native'

export function HomeScreen() {
  const t = useTheme()
  const router = useRouter()
  return (
    <Screen>
      <Text variant="label">Home</Text>
      <Text variant="display" style={{ marginTop: t.spacing(1) }}>Your wardrobe</Text>
      <View style={{ marginTop: t.spacing(8) }}>
        <EmptyState
          title="Your wardrobe is empty."
          description="Add a few items to get started."
          action={{ label: 'Add clothes', onPress: () => router.push('/closet') }}
        />
      </View>
    </Screen>
  )
}
```

Create `apps/mobile/src/features/closet/ClosetScreen.tsx`:

```tsx
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { EmptyState } from '@/ui/EmptyState'
import { useTheme } from '@/theme/ThemeProvider'
import { View } from 'react-native'

export function ClosetScreen() {
  const t = useTheme()
  return (
    <Screen>
      <Text variant="label">Closet</Text>
      <Text variant="display" style={{ marginTop: t.spacing(1) }}>All your clothes</Text>
      <View style={{ marginTop: t.spacing(8) }}>
        <EmptyState title="Nothing here yet." description="Adding clothes arrives with the next update of this build." />
      </View>
    </Screen>
  )
}
```

- [ ] **Step 5: Маршруты**

Replace `apps/mobile/app/_layout.tsx`:

```tsx
import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from '@/theme/ThemeProvider'
import { fontAssets } from '@/theme/fonts'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { AuthGate } from '@/features/auth/AuthGate'
import { supabase } from '@/data/supabase'
import { queryClient } from '@/data/query-client'

SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [loaded] = useFonts(fontAssets)
  useEffect(() => {
    if (loaded) SplashScreen.hideAsync()
  }, [loaded])
  if (!loaded) return null
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <QueryClientProvider client={queryClient}>
            <AuthProvider client={supabase}>
              <AuthGate>
                <StatusBar style="dark" />
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="(tabs)" />
                  <Stack.Screen name="settings" options={{ presentation: 'formSheet', headerShown: true, title: 'Settings' }} />
                </Stack>
              </AuthGate>
            </AuthProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}
```

Create `apps/mobile/app/(tabs)/_layout.tsx`:

```tsx
import { Ionicons } from '@expo/vector-icons'
import { Tabs } from 'expo-router'
import { useTheme } from '@/theme/ThemeProvider'

type IconName = keyof typeof Ionicons.glyphMap

const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Home', icon: 'home-outline', iconActive: 'home' },
  { name: 'closet', title: 'Closet', icon: 'shirt-outline', iconActive: 'shirt' },
  { name: 'plan', title: 'Plan', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'style', title: 'Style', icon: 'color-palette-outline', iconActive: 'color-palette' },
  { name: 'friends', title: 'Friends', icon: 'people-outline', iconActive: 'people' },
]

export default function TabsLayout() {
  const t = useTheme()
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: t.colors.primary,
        tabBarInactiveTintColor: t.colors.textSecondary,
        tabBarStyle: { backgroundColor: t.colors.surface, borderTopColor: t.colors.border },
        tabBarLabelStyle: { fontFamily: t.typography.secondary.fontFamily, fontSize: 12 },
        tabBarShowLabel: true,
      }}
    >
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: tab.title,
            tabBarAccessibilityLabel: tab.title,
            tabBarIcon: ({ color, focused, size }) => <Ionicons name={focused ? tab.iconActive : tab.icon} color={color} size={size} />,
          }}
        />
      ))}
    </Tabs>
  )
}
```

Create `apps/mobile/app/(tabs)/index.tsx`:

```tsx
import { HomeScreen } from '@/features/home/HomeScreen'
export default HomeScreen
```

Create `apps/mobile/app/(tabs)/closet/_layout.tsx` и `apps/mobile/app/(tabs)/plan/_layout.tsx` (одинаковое содержимое, в каждой папке свой файл):

```tsx
import { Stack } from 'expo-router'

export default function StackLayout() {
  return <Stack screenOptions={{ headerShown: false }} />
}
```

Create `apps/mobile/app/(tabs)/closet/index.tsx`:

```tsx
import { ClosetScreen } from '@/features/closet/ClosetScreen'
export default ClosetScreen
```

Create `apps/mobile/app/(tabs)/plan/index.tsx`:

```tsx
import { ComingSoon } from '@/ui/ComingSoon'
export default function Plan() {
  return <ComingSoon title="Plan" description="Save outfits for different days. Weather and a weekly calendar come after the wardrobe basics." />
}
```

Create `apps/mobile/app/(tabs)/style/index.tsx`:

```tsx
import { ComingSoon } from '@/ui/ComingSoon'
export default function Style() {
  return <ComingSoon title="Style" description="Try different clothing combinations from what you already own." />
}
```

Create `apps/mobile/app/(tabs)/friends/index.tsx`:

```tsx
import { ComingSoon } from '@/ui/ComingSoon'
export default function Friends() {
  return <ComingSoon title="Friends" description="Join styling challenges with friends. Wardrobes stay private unless you share them." />
}
```

Create `apps/mobile/app/settings.tsx`:

```tsx
import { Screen } from '@/ui/Screen'
import { Text } from '@/ui/Text'
import { useAuth } from '@/features/auth/AuthProvider'

export default function Settings() {
  const { session } = useAuth()
  return (
    <Screen>
      <Text variant="title">Account</Text>
      <Text variant="secondary">{session?.user.is_anonymous ? 'Guest wardrobe on this device. Account linking arrives in a later build.' : session?.user.email}</Text>
    </Screen>
  )
}
```

Delete `apps/mobile/app/index.tsx` и `apps/mobile/__tests__/smoke-test.tsx`.

- [ ] **Step 6: Тесты зелёные**

Run: `npm run mobile:test && npm -w apps/mobile run typecheck`
Expected: tabs (3) PASS, все остальные PASS, typecheck чистый. Если `renderRouter` жалуется на отсутствующий `SafeAreaProvider`, обернуть `wrapper` в тесте дополнительно в `SafeAreaProvider` с `initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }}`.

- [ ] **Step 7: Запуск на симуляторе с локальным Supabase**

```bash
supabase status | grep -E "API URL|Publishable"
```

Записать значения в `apps/mobile/.env` (`EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`). Затем:

Run: `cd apps/mobile && npx expo run:ios; cd ../..`
Expected: сплэш, затем Home с текстом «Your wardrobe is empty.», пять табов с подписями, тап по каждому открывает экран. В Supabase Studio (`http://127.0.0.1:54323`) → Authentication появился анонимный пользователь, в `public.profiles` его строка.

Перезапустить приложение: новый пользователь не создаётся (сессия восстановлена из хранилища).

- [ ] **Step 8: Коммит**

```bash
git add apps/mobile
git commit -m "Приложение: корневой layout с шрифтами и провайдерами, пять табов, пустые Home и Closet, заглушки Plan/Style/Friends

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
```

### Task 9: EAS, документация, финальная проверка

**Files:**
- Create: `apps/mobile/eas.json`, `apps/mobile/README.md`
- Modify: `README.md` (корень), `apps/web/README.md` (пути команд)

- [ ] **Step 1: eas.json**

Create `apps/mobile/eas.json`:

```json
{
  "cli": { "version": ">= 16.0.0", "appVersionSource": "remote" },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "ios": { "simulator": true }
    },
    "preview": {
      "distribution": "internal",
      "android": { "buildType": "apk" },
      "ios": { "simulator": true }
    },
    "production": {}
  },
  "submit": { "production": {} }
}
```

- [ ] **Step 2: README приложения**

Create `apps/mobile/README.md`:

```markdown
# Wardrobe App (mobile)

Expo SDK 58, expo-router, Supabase. Спека: `docs/superpowers/specs/2026-11-09-wardrobe-app-phase1-design.md`.

## Запуск

1. В корне репозитория: `npm install`, `npm run db:start` (Docker должен быть запущен).
2. `supabase status` → скопировать `API URL` и `Publishable key` в `apps/mobile/.env` по образцу `.env.example`.
3. `cd apps/mobile && npx expo run:ios` (симулятор) или `npx expo start` и Expo Go на телефоне (телефон и Mac в одной сети; для локального Supabase указать IP Mac вместо 127.0.0.1).

## Тесты

- `npm run mobile:test` — Jest (jest-expo, Testing Library)
- `npm run db:test` — pgTAP‑тесты RLS
- `npm -w apps/mobile run typecheck`

## Тема

`EXPO_PUBLIC_THEME=purple` (по умолчанию) или `paper` (палитра лендинга). Токены в `src/theme/tokens.ts`.

## Сборки

`eas.json`: профиль `preview` даёт Android APK и iOS‑сборку для симулятора. Нужен аккаунт Expo (`npx eas-cli login`). TestFlight и магазины после появления Apple Developer аккаунта.

## Структура

- `app/` — маршруты expo-router (табы Home, Closet, Plan, Style, Friends; `settings` как form sheet)
- `src/theme` — токены и провайдер темы
- `src/ui` — базовые компоненты
- `src/data` — клиент Supabase, env, хранилище сессии
- `src/features/*` — экраны по областям
```

- [ ] **Step 3: Обновить README лендинга**

В `apps/web/README.md` в разделе Commands заменить первую строку на `- `npm run dev -- --port 3100` — dev server (http://localhost:3100); из корня репозитория: `npm run web:dev`` и в разделе Deploy после пункта 2 добавить: «Root Directory проекта Vercel: `apps/web` (уже настроен)».

- [ ] **Step 4: Полная проверка**

Run: `npm test && npm run typecheck && npm run db:test && npm run web:build`
Expected: все workspaces зелёные, pgTAP 14/14, сборка лендинга успешна.

- [ ] **Step 5: Коммит и пуш ветки**

```bash
git add -A
git commit -m "Приложение: конфигурация EAS и документация монорепо

Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>"
git push -u origin feat/mobile-foundation
```

Expected: Vercel собирает preview для ветки из `apps/web` без ошибок.
