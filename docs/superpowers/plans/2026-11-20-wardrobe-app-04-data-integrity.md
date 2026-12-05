# Wardrobe App, план 4: целостность данных и долги после фазы 1

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Закрыть отложенные замечания ревью фазы 1 из бэклога: атомарное сохранение аутфита через RPC, надёжный повтор снимка, загрузчик подписанных URL без дублей, сироты в Storage при отмене, кэш первого запуска после обновления, тексты ошибок аккаунта, тост при ошибке завершения тура, повторный запуск тура.

**Architecture:** Сохранение аутфита переезжает в Postgres-функцию `save_outfit` (security invoker: RLS и триггер `assert_same_owner` действуют как раньше), клиентский код обеих реализаций `OutfitsRepo` становится одним вызовом; memory‑реализация зеркалит атомарность. Остальные пункты — локальные правки в `src/data` и `src/features` с тестами рядом с существующими (`apps/mobile/__tests__`). Схема меняется одной миграцией `0004`, pgTAP‑тест расширяется в том же файле `wardrobe_rls.test.sql`.

**Tech Stack:** Supabase (Postgres 17, pgTAP, PostgREST RPC), `@supabase/supabase-js` 2, Expo SDK 58, `@tanstack/react-query` 5, jest-expo + RNTL 14.

**Spec:** `docs/superpowers/specs/2026-11-09-wardrobe-app-phase1-design.md` (разделы 8, 9, 11, 12, 14) и бэклог `docs/superpowers/backlog/2026-11-11-phase1-closing-backlog.md` (источник требований этого плана).

**Предыдущие планы:** 1–3 выполнены и слиты в main (`a259eae`). Интерфейсы, на которые опирается план (все в `apps/mobile/src`): `Repos { ownerId, newId(), locations, items, snapshots, outfits, storage, signedUrls, profile, media }`, `createMemoryRepos({ ownerId, seed, media })` с `repos.state` и `repos.failNext(...)`, `createSupabaseRepos(client, ownerId, media)`, `createSignedUrlLoader(source, { ttlMs, now })`, `ensureCacheOwner(qc, ownerId, { storage, isCurrent })`, `describeAuthError(e)` и `AUTH_ERROR_COPY`, `useSaveItem()` с `discardProgress()`, `useCreateSnapshot()`, `TourProvider`/`useTour()`, `OnboardingProvider`/`useOnboarding()`, `useToast().show({ message })`, `renderApp(routes, { initialUrl, seed, media })` из `src/test/renderApp.tsx`.

## Global Constraints

- Node.js ≥ 24.3, Expo SDK 58; новые npm‑пакеты не добавляются.
- Все данные через репозитории из `src/data/repos`; экраны не импортируют `supabase`. Тесты экранов используют только memory‑реализации.
- Локальный Supabase: `colima start`, затем `supabase start` из корня; pgTAP — `npm run db:test`; типы — `npm run db:types` (перезаписывает `packages/db/src/database.types.ts`).
- Миграции только добавляются (`supabase/migrations/0004_*.sql`), прежние файлы не редактируются. Хостед‑проект получает SQL через SQL editor (runbook в `apps/mobile/README.md`), журнала `supabase_migrations` там нет.
- RPC `save_outfit` — `security invoker`, `set search_path = ''`, права: `revoke all ... from public, anon`, `grant execute ... to authenticated` (как у `delete_my_account`).
- Тексты интерфейса на английском, без слоганов. Коды ошибок Postgres остаются в объектах ошибок как есть, тексты даёт `describeError`/`describeAuthError`.
- Тесты фазы 1 продолжают проходить: 177 Jest (`npm run mobile:test` из корня), 92 Vitest, 4 db, 33 pgTAP; меняются только тесты, чьё поведение план меняет (перечислены в задачах).
- Коммиты на русском языке с trailer `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.

## Review Focus

1. Сохранение аутфита с вещью, которую параллельно удалили: RPC падает целиком (42501 или 23503), в БД нет ни полупустого аутфита, ни частичного состава; экран показывает «Some items are no longer in your wardrobe. Pick them again». Тест в Task 1 (pgTAP) и Task 2 (memory: после ошибки `state.outfits` пуст).
2. Повтор «Save snapshot» после потерянного ответа с той же фотографией, но исправленной заметкой: один файл в Storage, один снимок, заметка новая. Тест в Task 4.
3. Двадцать карточек Closet запрашивают один и тот же путь в разных тиках, пока первый батч ещё в сети: один запрос к Storage, а не двадцать. Тест в Task 5.
4. Пользователь отменил сохранение вещи после удачной загрузки фото, но до записи строки картинки: файл удалён из Storage, строка вещи удалена; сбой удаления файла не ломает закрытие экрана. Тест в Task 6.
5. Первый запуск после обновления приложения, когда на диске лежит кэш без метки владельца: кэш не показывается, пока сервер не ответил (считается чужим). Тест в Task 7.

---

## Структура файлов

```
supabase/
  migrations/0004_save_outfit.sql           # RPC save_outfit (создать)
  tests/wardrobe_rls.test.sql               # + 5 проверок RPC, plan(38) (изменить)
packages/db/src/database.types.ts           # перегенерировать (save_outfit в Functions)
apps/mobile/
  src/data/repos/supabase.ts                # outfits.create/update → rpc('save_outfit'); replaceItems удалить
  src/data/repos/memory.ts                  # outfits.create/update атомарны; failNext('outfits.save')
  src/data/signed-url-loader.ts             # inflight-дедупликация между тиками
  src/data/owner-cache.ts                   # нет метки владельца → кэш чужой
  src/data/repos/auth.ts                    # AUTH_ERROR_COPY.emailTaken + ветка в describeAuthError
  src/features/intake/useSaveItem.ts        # discardProgress чистит файл в Storage
  src/features/snapshots/useSnapshots.ts    # попытка привязана к объекту PreparedImage, а не к эвристике
  src/features/tour/TourProvider.tsx        # start() идемпотентен
  src/features/help/HelpSection.tsx         # повторный Replay не ставит второй таймер
  src/features/auth/AuthProvider.tsx        # комментарий про SIGNED_OUT при отклонённом refresh
  app/_layout.tsx                           # onEnd тура: ошибка complete() → тост
  README.md                                 # runbook: SQL 0004 для хостед-проекта
  __tests__/outfits-supabase-test.ts        # переписать под rpc
  __tests__/outfits-repo-test.ts            # атомарность вместо «строка остаётся»
  __tests__/snapshots-test.tsx              # + повтор с новой заметкой
  __tests__/signed-url-loader-test.ts       # + inflight
  __tests__/save-item-test.ts или intake-single-test.tsx  # + discard чистит Storage
  __tests__/owner-cache-test.ts             # «no stored owner» → кэш очищается
  __tests__/errors-test.ts                  # + email_exists
  __tests__/tour-test.tsx                   # + start() дважды, + тост при ошибке complete
docs/superpowers/backlog/2026-11-11-phase1-closing-backlog.md   # вычеркнуть закрытое
```

---

### Task 1: RPC `save_outfit` в Postgres

**Files:**
- Create: `supabase/migrations/0004_save_outfit.sql`
- Modify: `supabase/tests/wardrobe_rls.test.sql` (`select plan(33)` → `select plan(38)`, блок перед `-- delete_my_account`)
- Modify (generated): `packages/db/src/database.types.ts`

**Interfaces:**
- Produces: SQL‑функция `public.save_outfit(p_id uuid, p_name text, p_notes text, p_item_ids uuid[]) returns void`. Семантика: `insert into outfits (id, name, notes) ... on conflict (id) do update set name = excluded.name, notes = excluded.notes` (owner_id по умолчанию `auth.uid()`; конфликт по чужому id не обновит чужую строку, потому что RLS‑политика `outfits: own` отфильтрует её в `do update`, и PostgREST вернёт 42501 от `with check`); затем `delete from outfit_items where outfit_id = p_id and not (item_id = any(p_item_ids))`; затем `insert into outfit_items (outfit_id, item_id, sort_order) select p_id, id, ord - 1 from unnest(p_item_ids) with ordinality as u(id, ord) on conflict (outfit_id, item_id) do update set sort_order = excluded.sort_order`. Всё в одной транзакции вызова; любая ошибка (42501 из триггера, 23503, 23505) откатывает всё.
- TypeScript‑тип в `Database['public']['Functions']['save_outfit']`: `{ Args: { p_id: string; p_name: string; p_notes: string | null; p_item_ids: string[] }; Returns: undefined }`.

- [ ] **Step 1: Добавить pgTAP‑проверки (падают: функции нет)**

В `wardrobe_rls.test.sql` после блока Storage B и перед `-- delete_my_account`, под пользователем A (`set local role authenticated; set local request.jwt.claims = '{"sub":"11111111-...","role":"authenticated"}'`):

```sql
-- save_outfit: атомарно
select lives_ok($$select public.save_outfit('aaaaaaaa-0000-0000-0000-000000000031', 'Trip', null, array['aaaaaaaa-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000013']::uuid[])$$, 'save_outfit создаёт аутфит с составом');
select is((select array_agg(item_id order by sort_order) from public.outfit_items where outfit_id = 'aaaaaaaa-0000-0000-0000-000000000031'), array['aaaaaaaa-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000013']::uuid[], 'состав в порядке p_item_ids');
select lives_ok($$select public.save_outfit('aaaaaaaa-0000-0000-0000-000000000031', 'Trip 2', 'rain', array['aaaaaaaa-0000-0000-0000-000000000013']::uuid[])$$, 'повтор с тем же id обновляет имя и заменяет состав');
select is((select name || '|' || coalesce(notes,'') || '|' || (select count(*) from public.outfit_items where outfit_id = 'aaaaaaaa-0000-0000-0000-000000000031')::text from public.outfits where id = 'aaaaaaaa-0000-0000-0000-000000000031'), 'Trip 2|rain|1', 'имя, заметка и состав заменены');
select throws_ok($$select public.save_outfit('aaaaaaaa-0000-0000-0000-000000000032', 'Bad', null, array['aaaaaaaa-0000-0000-0000-000000000002','bbbbbbbb-0000-0000-0000-000000000001']::uuid[])$$, '42501', null, 'чужая вещь в составе отклоняется');
select is((select count(*) from public.outfits where id = 'aaaaaaaa-0000-0000-0000-000000000032'), 0::bigint, 'при отказе аутфит не создан (атомарно)');
```

Это 6 утверждений: `select plan(33)` → `select plan(39)`. Отдельно под `set local role anon` (рядом с проверкой `delete_my_account` для anon): `select throws_ok($$select public.save_outfit(gen_random_uuid(), 'x', null, '{}'::uuid[])$$, '42501', null, 'anon не может вызвать save_outfit');` — итого `plan(40)`.

Примечание: вещь `bbbbbbbb-...-0001` создаётся пользователем B ниже по файлу (строка ~74). Если блок A идёт раньше, перенести новые проверки A после блока B, переключив `request.jwt.claims` обратно на A (как уже делается перед `update объекта A от B не прошёл`).

- [ ] **Step 2: Запустить pgTAP и убедиться, что падает**

Run: `npm run db:reset && npm run db:test` (из корня)
Expected: FAIL, `function public.save_outfit(...) does not exist`.

- [ ] **Step 3: Написать миграцию `0004_save_outfit.sql`**

Сигнатура и тело по блоку Interfaces. Заголовочный комментарий на русском: зачем RPC (атомарность вместо upsert‑then‑delete). Права как у `delete_my_account`: `revoke all on function public.save_outfit(uuid, text, text, uuid[]) from public, anon; grant execute ... to authenticated;`. `language plpgsql security invoker set search_path = ''` (таблицы с префиксом `public.`).

- [ ] **Step 4: Запустить pgTAP**

Run: `npm run db:reset && npm run db:test`
Expected: `All tests successful`, 40 проверок.

- [ ] **Step 5: Перегенерировать типы**

Run: `npm run db:types && git diff --stat packages/db/src/database.types.ts`
Expected: в diff появился `"save_outfit"` в `Functions`. Проверить `npm run typecheck` (из корня) — без ошибок.

- [ ] **Step 6: Commit**

```bash
git add supabase/migrations/0004_save_outfit.sql supabase/tests/wardrobe_rls.test.sql packages/db/src/database.types.ts
git commit -m "БД: RPC save_outfit — атомарное сохранение аутфита и состава"
```

---

### Task 2: Supabase- и memory‑реализации `OutfitsRepo` через `save_outfit`

**Files:**
- Modify: `apps/mobile/src/data/repos/supabase.ts` (функции `replaceItems`, `outfits.create`, `outfits.update`)
- Modify: `apps/mobile/src/data/repos/memory.ts` (`outfits.create`, `outfits.update`, тип `failNext`)
- Modify: `apps/mobile/src/data/repos/types.ts` (комментарии к `OutfitsRepo.create/update`)
- Test: `apps/mobile/__tests__/outfits-supabase-test.ts`, `apps/mobile/__tests__/outfits-repo-test.ts`

**Interfaces:**
- Consumes: RPC из Task 1.
- Produces: `OutfitsRepo.create(input, id)` и `update(id, input)` — один вызов `client.rpc('save_outfit', { p_id, p_name, p_notes, p_item_ids })`, затем `getOutfit(id)`. `replaceItems` и обработка 23505 в `create` удаляются. `MemoryRepos.failNext` принимает `'outfits.save'` вместо `'outfits.items'`: ошибка бросается до любой записи в `state`.

- [ ] **Step 1: Переписать `outfits-supabase-test.ts`**

`fakeDb()` получает `rpc: jest.fn()`‑подобный метод: `rpc(name, args)` пишет в `log` строку `rpc ${name}`, при `name === 'save_outfit'` делает upsert в `outfits` и полную замену `links` для `args.p_id` по `args.p_item_ids` (с `sort_order` по индексу), возвращает `{ data: null, error: null }`; `loseNextRpcResponse()` — записывает, но возвращает `{ error: { message: 'Network request failed' } }`. Ветки `insert/update/upsert/delete` для `outfits`/`outfit_items` удалить (остаётся `select`). Тесты:

```ts
test('outfit create is one RPC with the client id and the ordered item set, then a read', async () => {
  // expect(db.log).toEqual(['rpc save_outfit', 'select outfits'])
  // expect(db.rpcArgs[0]).toEqual({ p_id: 'o-1', p_name: 'Monday', p_notes: null, p_item_ids: ['a', 'b'] })
})
test('retry after a lost RPC response: the same id updates name and items, one outfit', ...)  // как прежний второй тест, но через loseNextRpcResponse
test('update is the same RPC with the existing id', ...)                                   // log: ['rpc save_outfit', 'select outfits']
test('an RPC error is thrown as is (code preserved)', ...)                                  // rpc → { error: { code: '42501', message: 'item does not belong to you' } } → rejects.toMatchObject({ code: '42501' })
```

- [ ] **Step 2: Переписать `outfits-repo-test.ts`**

Третий тест остаётся (повтор с тем же id — один аутфит). Четвёртый тест заменить:

```ts
test('outfits: a rejected item set leaves nothing behind (atomic like the RPC); retry with the same id creates one outfit', async () => {
  const r = createMemoryRepos({ ownerId: 'me', seed: { items: [makeItem({ id: 'a' })] } })
  await expect(r.outfits.create({ name: 'Trip', notes: null, itemIds: ['ghost'] }, 'o')).rejects.toMatchObject({ code: '42501' })
  expect(r.state.outfits).toHaveLength(0)
  await r.outfits.create({ name: 'Trip', notes: null, itemIds: ['a'] }, 'o')
  expect(r.state.outfits).toHaveLength(1)
})
test('outfits: failNext("outfits.save") fails before anything is written', async () => {
  // r.failNext('outfits.save'); create → rejects; state.outfits пуст; update существующего → rejects, имя не изменилось
})
```

Найти прочие использования `failNext('outfits.items')`: `grep -rn "outfits.items" apps/mobile/__tests__` и перевести на `'outfits.save'`.

- [ ] **Step 3: Запустить оба файла и убедиться, что падают**

Run: `cd apps/mobile && npx jest __tests__/outfits-supabase-test.ts __tests__/outfits-repo-test.ts`
Expected: FAIL (`unexpected insert outfits`, `expected length 0, received 1`).

- [ ] **Step 4: Реализовать**

`supabase.ts`: удалить `replaceItems`; `create` и `update` — `const { error } = await client.rpc('save_outfit', { p_id: id, p_name: input.name, p_notes: input.notes, p_item_ids: input.itemIds }); if (error) fail(error); return getOutfit(id)` с прежней проверкой «Outfit disappeared after saving». Импорт `isDuplicateError` в этом файле больше не нужен.
`memory.ts`: в `create` сначала `maybeFail('outfits.save')`, затем `assertOwnItems(input.itemIds)`, и только потом запись/обновление строки и состава; `update` — `maybeFail('outfits.save')` перед проверками. Обновить комментарии («как в RPC save_outfit: либо всё, либо ничего»).
`types.ts`: комментарий к `create` — «Атомарно через RPC save_outfit: повтор с тем же id обновляет имя, заметку и состав».

- [ ] **Step 5: Запустить все Jest**

Run: `npm run mobile:test` (из корня)
Expected: PASS, 177 + 3 новых = 180 тестов (точное число подтвердить по выводу).

- [ ] **Step 6: Commit**

```bash
git add apps/mobile/src/data/repos apps/mobile/__tests__/outfits-supabase-test.ts apps/mobile/__tests__/outfits-repo-test.ts
git commit -m "Аутфиты: сохранение одним вызовом save_outfit, memory-репозиторий атомарен"
```

---

### Task 3: Runbook для хостед‑проекта и бэклог

**Files:**
- Modify: `apps/mobile/README.md` (раздел «Накат миграций на хостед Supabase»)
- Modify: `docs/superpowers/backlog/2026-11-11-phase1-closing-backlog.md`

- [ ] **Step 1: README**

В раздел добавить пункт: миграция `0004_save_outfit.sql` применяется тем же способом (SQL editor, содержимое файла целиком); проверка после применения:

```sql
select proname, prosecdef from pg_proc where proname = 'save_outfit';
```

Ожидается одна строка, `prosecdef = false` (security invoker). Приложение, собранное после этого плана, без функции не сможет сохранять аутфиты (PostgREST 404 `PGRST202`): накатить SQL до раздачи новой сборки.

- [ ] **Step 2: Бэклог**

В бэклоге пункты, которые закрывает план, пометить `~~…~~ — закрыто планом 4 (2026-11-20)`: атомарность, ключ повтора снимка, загрузчик URL, UUID/тест `replaceItems`, сирота `discardProgress`, кэш первого запуска, «email уже используется», `void complete()`, Replay дважды, комментарий про `SIGNED_OUT`. Остальное остаётся.

- [ ] **Step 3: Commit**

```bash
git add apps/mobile/README.md docs/superpowers/backlog/2026-11-11-phase1-closing-backlog.md
git commit -m "Документация: runbook миграции 0004, бэклог после плана 4"
```

---

### Task 4: Повтор снимка привязан к объекту фото

**Files:**
- Modify: `apps/mobile/src/features/snapshots/useSnapshots.ts` (`useCreateSnapshot`)
- Test: `apps/mobile/__tests__/snapshots-test.tsx`

**Interfaces:**
- Produces: `useCreateSnapshot()` с прежней сигнатурой. Внутри `attempt` хранит `{ image: PreparedImage | null; id: string | null; uploaded: boolean }`; новая попытка начинается, когда `input.image !== attempt.current.image` (идентичность объекта; `IntakeProvider.getPrepared` кэширует `PreparedImage` на выбранное фото, поэтому между Retry объект тот же). `locationId` и `note` берутся из каждого вызова и не входят в ключ.

- [ ] **Step 1: Тест**

В `snapshots-test.tsx` по образцу теста «double tap on Save snapshot creates one snapshot»:

```tsx
test('retry after a lost response with an edited note: one upload, one snapshot, the new note', async () => {
  // seed: одно место; media возвращает одно фото
  // repos.failNext('snapshots.create', 'Network request failed') — memory-реализация бросает после записи? Нет: failNext бросает до записи.
  // Поэтому эмулировать «потерянный ответ» как в data-integrity-test: обернуть repos.snapshots.create так, чтобы он записывал и затем бросал Error('Network request failed').
  // Шаги: ввести note 'first', Save → ошибка на экране; исправить note на 'second', Save → успех.
  // expect(repos.state.snapshots).toHaveLength(1); expect(repos.state.snapshots[0].note).toBe('second')
  // expect(Object.keys(repos.state.storage ?? repos.state.objects)).toHaveLength(1)  — имя поля с объектами Storage смотреть в memory.ts (state)
})
```

Примечание: при текущей эвристике заметка входит в ключ, поэтому второй Save стартует новую попытку с новым id и вторым файлом — тест упадёт на количестве файлов.

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `cd apps/mobile && npx jest __tests__/snapshots-test.tsx -t 'edited note'`
Expected: FAIL (2 файла в Storage или 2 снимка).

- [ ] **Step 3: Реализовать по блоку Interfaces**

Удалить строку с `key` и `byteLength`. Комментарий: «Попытка привязана к объекту фото: IntakeProvider отдаёт один и тот же PreparedImage на одно выбранное фото, другое фото = новая попытка; место и заметка могут меняться между Retry».

- [ ] **Step 4: Запустить файл**

Run: `cd apps/mobile && npx jest __tests__/snapshots-test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/features/snapshots/useSnapshots.ts apps/mobile/__tests__/snapshots-test.tsx
git commit -m "Снимки: повтор сохранения привязан к объекту фото, а не к эвристике размера"
```

---

### Task 5: Загрузчик подписанных URL без дублей между тиками

**Files:**
- Modify: `apps/mobile/src/data/signed-url-loader.ts`
- Test: `apps/mobile/__tests__/signed-url-loader-test.ts`

**Interfaces:**
- Produces: тот же `SignedUrlLoader`. Внутри `inflight: Map<string, Promise<string | undefined>>`: `load(path)` при отсутствии свежего кэша возвращает существующий промис из `inflight`, иначе ставит путь в очередь и кладёт промис в `inflight`; `flush` удаляет пути батча из `inflight` после `resolve/reject`. `clear()` чистит кэш, но не `inflight`.

- [ ] **Step 1: Тест**

```ts
test('a path requested again while its batch is in flight reuses the pending request', async () => {
  let release!: (v: Record<string, string>) => void
  const signedUrls = jest.fn(() => new Promise<Record<string, string>>((r) => (release = r)))
  const loader = createSignedUrlLoader({ signedUrls }, { ttlMs: 1000, now: () => 0 })
  const first = loader.load('p')
  await Promise.resolve() // батч ушёл в сеть
  const second = loader.load('p') // другой тик, ответ ещё не пришёл
  release({ p: 'url' })
  expect(await Promise.all([first, second])).toEqual(['url', 'url'])
  expect(signedUrls).toHaveBeenCalledTimes(1)
  // после ответа новый load() с другим путём снова идёт в сеть
})
```

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `cd apps/mobile && npx jest __tests__/signed-url-loader-test.ts`
Expected: FAIL, `toHaveBeenCalledTimes(1)` получил 2.

- [ ] **Step 3: Реализовать по блоку Interfaces**

- [ ] **Step 4: Запустить файл**

Expected: PASS, 4 теста.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/data/signed-url-loader.ts apps/mobile/__tests__/signed-url-loader-test.ts
git commit -m "Подписанные URL: повторный запрос пути ждёт уже ушедший батч"
```

---

### Task 6: `discardProgress` убирает загруженный файл

**Files:**
- Modify: `apps/mobile/src/features/intake/useSaveItem.ts`
- Test: `apps/mobile/__tests__/intake-single-test.tsx`

**Interfaces:**
- Produces: `discardProgress()` — best‑effort: если `progress.uploaded`, сначала `repos.storage.remove([uploaded.path])`, затем `repos.items.remove(itemId)`; каждая ошибка глотается отдельно (`.catch(() => {})`), порядок: файл, потом строка (строка `item_images` уходит каскадом вместе с вещью).

- [ ] **Step 1: Тест**

По образцу «upload failure keeps the card with Retry»: вызвать сбой на `items.addImage` после удачной загрузки (`repos.failNext` не покрывает `addImage` — обернуть `repos.items.addImage`, чтобы бросал `Error('Network request failed')`), нажать Close на карточке. Ожидания: `repos.state.items` пуст и объектов в Storage нет (поле с объектами смотреть в `memory.ts`). Второй сценарий: `repos.failNext('storage.remove')` — закрытие всё равно проходит, строка вещи удалена.

- [ ] **Step 2: Запустить, убедиться, что падает**

Run: `cd apps/mobile && npx jest __tests__/intake-single-test.tsx -t 'discard'`
Expected: FAIL (один объект в Storage).

- [ ] **Step 3: Реализовать по блоку Interfaces**

- [ ] **Step 4: Запустить файл** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/features/intake/useSaveItem.ts apps/mobile/__tests__/intake-single-test.tsx
git commit -m "Добавление вещи: отмена после загрузки фото удаляет файл из Storage"
```

---

### Task 7: Кэш без метки владельца считается чужим

**Files:**
- Modify: `apps/mobile/src/data/owner-cache.ts` (`ensureCacheOwner`)
- Test: `apps/mobile/__tests__/owner-cache-test.ts` (тест «no stored owner → cache kept and owner written»)

**Interfaces:**
- Produces: `ensureCacheOwner`: `mismatch = stored !== ownerId` (включая `null` и нечитаемую запись). Комментарий в docblock: «Метки нет (первый запуск этой версии после обновления или свежая установка): кэш считается чужим — один раз теряется только офлайн‑копия».

- [ ] **Step 1: Переписать тест**

```ts
test('no stored owner (first launch after an update) → cache cleared, persisted copy removed, owner written', async () => {
  // qc с данными; storage.getItem → null
  // expect(qc.getQueryData(...)).toBeUndefined(); expect(storage.removeItem).toHaveBeenCalledWith(QUERY_CACHE_KEY); expect(storage.setItem).toHaveBeenCalledWith(CACHE_OWNER_KEY, 'me')
})
```

- [ ] **Step 2: Запустить, убедиться, что падает** — Run: `cd apps/mobile && npx jest __tests__/owner-cache-test.ts`.

- [ ] **Step 3: Реализовать** — одна строка в `ensureCacheOwner` плюс docblock.

- [ ] **Step 4: Запустить файл и `data-gate`/`auth-provider` тесты** — Run: `cd apps/mobile && npx jest owner-cache auth-provider home` — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/data/owner-cache.ts apps/mobile/__tests__/owner-cache-test.ts
git commit -m "Офлайн-кэш: без метки владельца кэш считается чужим"
```

---

### Task 8: Тексты ошибок аккаунта и комментарий про SIGNED_OUT

**Files:**
- Modify: `apps/mobile/src/data/repos/auth.ts` (`AUTH_ERROR_COPY`, `describeAuthError`)
- Modify: `apps/mobile/src/features/auth/AuthProvider.tsx` (комментарий у `SIGNED_OUT`)
- Test: `apps/mobile/__tests__/errors-test.ts`

**Interfaces:**
- Produces: `AUTH_ERROR_COPY.emailTaken = 'This email is already linked to another account. Log out and log in with it instead'`. `describeAuthError`: `err.code === 'email_exists'` или `/already (been )?registered/i.test(message)` → `emailTaken` (проверка стоит до `badCode`).

- [ ] **Step 1: Тест** — в `errors-test.ts` добавить:

```ts
test('auth errors: an email that belongs to another account', () => {
  expect(describeAuthError({ code: 'email_exists', message: 'Email address already registered by another user', status: 422 })).toBe(AUTH_ERROR_COPY.emailTaken)
  expect(describeAuthError({ message: 'A user with this email address has already been registered' })).toBe(AUTH_ERROR_COPY.emailTaken)
})
```

- [ ] **Step 2: Запустить, убедиться, что падает** — Run: `cd apps/mobile && npx jest __tests__/errors-test.ts`.

- [ ] **Step 3: Реализовать**; в `AuthProvider` над `if (event === 'SIGNED_OUT')` комментарий: «SIGNED_OUT приходит и при отклонённом refresh‑токене (отозван на сервере, устройство долго офлайн): по спеке (раздел 9) привязанный пользователь молча становится гостем с пустым гардеробом; уведомление — отдельное решение (бэклог)».

- [ ] **Step 4: Запустить файл** — Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/data/repos/auth.ts apps/mobile/src/features/auth/AuthProvider.tsx apps/mobile/__tests__/errors-test.ts
git commit -m "Аккаунт: текст для занятого email, комментарий про SIGNED_OUT при отклонённом refresh"
```

---

### Task 9: Тур: идемпотентный `start()`, Replay без двойного таймера, тост при ошибке завершения

**Files:**
- Modify: `apps/mobile/src/features/tour/TourProvider.tsx` (`start`)
- Modify: `apps/mobile/src/features/help/HelpSection.tsx` (`replay`)
- Modify: `apps/mobile/app/_layout.tsx` (`onEnd`)
- Test: `apps/mobile/__tests__/tour-test.tsx`

**Interfaces:**
- Produces: `start()` ничего не делает, если `activeRef.current !== null`. `replay()` перед `setTimeout` очищает предыдущий `timer.current`. В `_layout.tsx` компонент, рендерящий `TourProvider`, берёт `useToast()` (убедиться, что `ToastProvider` выше по дереву; если нет — завести небольшой компонент `TourHost` внутри `ToastProvider`) и передаёт `onEnd={() => complete().catch((e) => toast.show({ message: describeError(e) }))}`.

- [ ] **Step 1: Тесты** — в `tour-test.tsx`:

```tsx
test('start() while the tour is running keeps the current step', async () => {
  // запустить тур, нажать Next (шаг 2), вызвать tour.start() повторно (через HelpSection «Show the tour again» с fake timers или напрямую через useTour в тестовом компоненте) → счётчик остаётся «2 of 6»
})
test('a failing profile update at the end of the tour shows a toast', async () => {
  // repos.profile.markOnboardingComplete = async () => { throw new Error('Network request failed') }
  // пройти Skip → на экране текст "You're offline. Try again when you're back online"
})
```

- [ ] **Step 2: Запустить, убедиться, что падают** — Run: `cd apps/mobile && npx jest __tests__/tour-test.tsx`.

- [ ] **Step 3: Реализовать по блоку Interfaces**

- [ ] **Step 4: Запустить `npm run mobile:test` целиком** — Expected: PASS, число тестов = 177 + добавленные в Tasks 2, 4, 5, 6, 8, 9.

- [ ] **Step 5: Commit**

```bash
git add apps/mobile/src/features/tour/TourProvider.tsx apps/mobile/src/features/help/HelpSection.tsx apps/mobile/app/_layout.tsx apps/mobile/__tests__/tour-test.tsx
git commit -m "Тур: повторный запуск не сбрасывает шаг, ошибка завершения показывает тост"
```

---

### Task 10: Финальная проверка

- [ ] **Step 1:** `npm run typecheck` (корень) — без ошибок.
- [ ] **Step 2:** `npm run mobile:test` и `npm run web:test` — все PASS; записать итоговые числа.
- [ ] **Step 3:** `npm run db:reset && npm run db:test` — 40 pgTAP PASS.
- [ ] **Step 4:** `git status` чистый, `git log --oneline a259eae..HEAD` показывает коммиты задач 1–9.

---

## Self-review

- **Покрытие бэклога:** раздел «Для плана 4 (данные)»: атомарность (T1–T2), ключ повтора (T4), загрузчик (T5), UUID/тест `replaceItems` (T2: интерполяция строки исчезла, RPC принимает `uuid[]`), сирота (T6), предпроверка 0003 (уже в README, без изменений), кэш профиля без метки (T7). «Аккаунт»: комментарий SIGNED_OUT и «email уже используется» (T8); устаревшая сессия и гостевые сироты остаются в бэклоге. «Онбординг/тур»: `void complete()` и Replay дважды (T9); интенты, `needsOnboarding === null`, VoiceOver, `scrollToEnd` остаются (продуктовые решения). «Тесты и инфраструктура» остаются.
- **Типы:** `save_outfit` аргументы `p_id/p_name/p_notes/p_item_ids` одинаковы в T1 (SQL и types), T2 (rpc‑вызов и тест). `failNext('outfits.save')` в T2 заменяет `'outfits.items'` везде.
- **Пропорция:** код в плане только там, где тест или SQL задаёт точные значения.
