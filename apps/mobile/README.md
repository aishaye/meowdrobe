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

Файл `.env` в git не попадает, поэтому облачная сборка его не видит, а `127.0.0.1` в облаке бессмыслен. Приложение по задумке не стартует без `EXPO_PUBLIC_SUPABASE_URL` и `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`src/data/env.runtime.ts` бросает ошибку). Перед `eas build` задайте значения **хостед-проекта** как переменные окружения EAS:

```
npx eas-cli env:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value <https://xxxx.supabase.co> --environment preview
npx eas-cli env:create --scope project --name EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY --value <sb_publishable_...> --environment preview
```

То же можно сделать в Expo dashboard (Project → Environment variables). Publishable key публичный по назначению (защита данных держится на RLS), хранить его в EAS безопасно. Service role key туда не кладём никогда.

## Накат миграций на хостед Supabase

Миграция `0001` была применена вручную через SQL editor (см. `apps/web/README.md`), поэтому `supabase_migrations.schema_migrations` хостед-проекта о ней не знает, и `supabase db push` попытался бы выполнить её повторно. Порядок:

1. `supabase link --project-ref <ref>`
2. `supabase migration list` — в колонках Local/Remote видны версии файлов (префикс имени файла до `_`, например `0001`). Пометьте `0001` как применённую, указав версию ровно так, как её показал список: `supabase migration repair --status applied 0001`. Повторный `migration list` должен показать `0001` и в Local, и в Remote.
3. `supabase db push` — применит `0002_wardrobe.sql`.
4. Dashboard → Authentication → Sign In / Providers → включить **Allow anonymous sign-ins** (`config.toml` действует только локально). Для анонимных входов включите captcha или проверьте rate limits (Authentication → Rate Limits).
5. Проверка после push (SQL editor): bucket `wardrobe` существует и 4 политики на `storage.objects` на месте.

```sql
select id, name, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'wardrobe';
select policyname, cmd from pg_policies
where schemaname = 'storage' and tablename = 'objects' and policyname like 'wardrobe:%'
order by policyname;
```

Ожидается одна строка bucket (`public = false`) и четыре политики: read/write/update/delete own folder.

- Миграция `0003_phase1_closing.sql` входит в тот же `supabase db push`. Она создаёт уникальный индекс по `(owner_id, lower(name))` мест и упадёт, если на проде уже есть имена, различающиеся только регистром. Перед `supabase db push` выполнить в SQL editor проверку; запрос должен вернуть 0 строк, иначе сначала переименовать дубли:

```sql
select owner_id, lower(name), count(*) from public.locations group by 1,2 having count(*) > 1;
```

- Миграция `0004_save_outfit.sql` создаёт RPC `public.save_outfit` (security invoker). У хостед-проекта нет журнала `supabase_migrations`, поэтому, как и `0001`–`0003`, она применяется через SQL editor: вставить содержимое файла целиком. Приложение, собранное из ветки плана 4, сохраняет аутфиты только через эту функцию: без неё PostgREST отвечает `PGRST202` («function not found»). Накатить SQL до раздачи новой сборки. Проверка после применения; ожидается одна строка, `prosecdef = false`:

```sql
select proname, prosecdef from pg_proc where proname = 'save_outfit';
```

- Письма с кодом: в Dashboard → Authentication → Email Templates у шаблонов **Magic Link** и **Change Email Address** вставить `{{ .Token }}` (как в `supabase/templates/otp.html`), иначе письмо содержит только ссылку, а приложение ждёт код.
- Authentication → Providers → Email: включить «Allow anonymous sign-ins» (уже требовалось) и оставить «Confirm email» выключенным для кодов. «Secure email change» оставить включённым, как в локальном `supabase/config.toml` (`double_confirm_changes = true`, с ним проходят локальные проверки): у анонимного пользователя нет текущего адреса, поэтому код уходит только на новый email. Подтверждение на оба адреса касалось бы смены уже привязанного email, а её в приложении нет.
- Локально коды видны в Mailpit: http://127.0.0.1:54324.

## Структура

- `app/` — маршруты expo-router (табы Home, Closet, Plan, Style, Friends; `settings` как form sheet)
- `src/theme` — токены и провайдер темы
- `src/ui` — базовые компоненты
- `src/data` — клиент Supabase, env, хранилище сессии
- `src/features/*` — экраны по областям

## Что уже работает

### План 2

- Места хранения: Closet → иконка «Places» в шапке: создание, переименование, удаление с переносом вещей, текущее место.
- Добавление: кнопка «Add clothes» на Home и в Closet → способ: одно фото (камера или галерея), несколько вещей на одном снимке, до 20 фото очередью, без фото.
- Closet: сетка, поиск по названию/бренду/тегам, фильтры по месту и категории, полка снимков внутри места.
- Карточка вещи: редактирование, перенос («Move»), удаление с Undo 5 секунд.
- Фото: сжатие до 1600 px JPEG 0.8, приватный bucket `wardrobe`, подписанные URL на час.

### План 3

- Аутфиты: Plan → Saved outfits → Build an outfit; просмотр, редактирование, удаление.
- Кошка-помощник на Home: тап открывает панель с быстрыми действиями и полем ввода («find my black coat», «where are my things», «move my boots», «help»). Помощник только открывает экраны.
- Онбординг: welcome → 3 вопроса → первое место → первые вещи; «Explore first» пропускает всё. Тур из 6 подсказок на первом Home; повтор в Settings → Help.
- Аккаунт: Settings → email → 6-значный код из письма; вход существующим email; Log out выходит только на этом устройстве и создаёт новую гостевую сессию; Delete my data чистит Storage и удаляет аккаунт.
- Офлайн: списки читаются из кэша до суток, в том числе при холодном старте с истёкшим токеном; картинки без сети могут не загрузиться; запись без сети отвечает «You're offline». Кэш на диске привязан к владельцу: при смене пользователя он очищается.

### План 4

- Сохранение аутфита атомарно: один вызов RPC `save_outfit` вместо upsert-then-delete.
- Повтор снимка привязан к объекту фото и сохраняет новую заметку.
- Загрузчик подписанных URL дедуплицирует запросы в полёте.
- Отмена сохранения вещи удаляет загруженный файл из Storage.
- Кэш без метки владельца считается чужим и очищается.
- Для занятого email показывается текст «email уже привязан».
- Тур: повторный запуск не сбрасывает шаг; ошибка завершения показывает тост.

## QA фазы 1 (12 сценариев)

Проверяется на симуляторе iPhone (iPhone SE-размер и обычный) и на Android-эмуляторе или устройстве. Камеры в симуляторе нет: фото добавлять через Photos.

1. Первый запуск: welcome → Get started → 3 вопроса (ответить на один, остальные Skip) → первое место → «Add manually» → карточка вещи → Save. Вещь на Home и в Closet.
2. Explore first: удалить приложение, запустить, нажать Explore first → пустой Home с туром из 6 подсказок; Skip на третьей. Перезапуск: тура нет, welcome нет.
3. Снимок, пакет из 3 фото, одна вещь из галереи: всё появляется в Closet с картинками. Перезапуск без сети: списки и названия вещей берутся из кэша, картинки могут не загрузиться (подписанные URL в фазе 1 не кэшируются).
4. Поиск и фильтры: «coat» в поиске, чип места, чип категории; Clear filters.
5. Карточка вещи: Edit (статус Packed), Move в другое место, Delete → Undo; Delete → ждать 5 с → в Studio строки и файла нет.
6. Места: переименовать, удалить место с вещами и снимком с переносом; файлы снимков удалены из bucket.
7. Аутфит: собрать из 2 вещей, открыть, Edit (добавить третью), Delete.
8. Кошка: «find my black coat» → Closet с поиском; «where are my things» → сводка → тап; «move my boots» → режим выбора → Move; «tell me a joke» → честный ответ; «help delete» → статья.
9. Аккаунт: Settings → email → код из Mailpit (опечатка → ошибка; верный → Signed in as); перезапуск сохраняет вход.
10. Log out → гостевой гардероб пуст; Already have an account → тот же email → код → прежний гардероб на месте (QA 11 брифа).
11. Без сети: выключить Wi-Fi → Closet читается из кэша; сохранить вещь → «You're offline»; включить → Retry дозагружает к той же вещи (в Studio одна строка).
12. Delete my data: два подтверждения → в Studio нет пользователя, bucket под его uid пуст; приложение на гостевом Home.

Соответствие номеров сценариям раздела 17 брифа сверяет владелец продукта; этот список покрывает всё, что реализовано в фазе 1.

## Известные проблемы

- Локальная нативная сборка iOS (`npx expo run:ios`) собирается на Xcode 27.2. Прежняя ошибка (`expo-modules-jsi` 58.0.22 не компилировался под Swift 6.2, `JavaScriptObject.swift:946: sending 'slot' risks causing data races`, upstream: https://github.com/expo/expo/issues/52754) относилась к Xcode 26.x; на нём сборка возможна через EAS (образ sdk-58 использует Xcode 27).
- После добавления нативных модулей приложение нужно пересобрать командой `npx expo run:ios`: hot reload не умеет подгружать новые нативные модули. Симптом: `Cannot find native module 'ExpoImageManipulator'`.
- Apple и Google вход: кнопки появляются только при `EXPO_PUBLIC_ENABLE_SOCIAL_LOGIN=1` и пока ничего не делают (нужны Apple Developer аккаунт и Google Cloud консоль).
