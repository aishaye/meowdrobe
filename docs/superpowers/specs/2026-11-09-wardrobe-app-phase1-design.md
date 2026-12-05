# Wardrobe App, фаза 1. Дизайн‑спецификация мобильного приложения

Дата: 2026-11-09
Источник требований: бриф «Wardrobe App. Mobile Application Product and Engineering Brief» (владелец продукта Aisha, PDF передан в чате 2026-11-06)
Статус: черновик на ревью

## 1. Цель

Первый рабочий релиз мобильного приложения (iOS + Android), которое делает
одежду пользователя видимой и находимой: инвентарь вещей, несколько мест
хранения, быстрый ввод через фото, базовые аутфиты и кошка‑помощник.
Это фаза 1 брифа (раздел 2). Фазы 2 (погода, календарь, рандомайзер) и 3
(друзья, челленджи) в объём не входят, но схема данных и навигация их
предусматривают.

## 2. Решения, принятые в чате

| Вопрос | Решение | Кто решил |
| --- | --- | --- |
| Палитра | Фиолетовая из брифа (`#7654B4`). Палитра лендинга остаётся запасным вариантом: токены лежат в одном файле темы, чтобы переключить и сравнить | пользователь, 2026-11-09 |
| Бэкенд | Supabase: Auth, Postgres с RLS, Storage, тот же проект, что и у waitlist лендинга | пользователь |
| Репозиторий | Тот же репозиторий, лендинг переезжает в `apps/web`, приложение живёт в `apps/mobile` | пользователь (назвал папки «app» и «web»; см. §4, почему `apps/mobile`) |
| Вход | Сейчас не в фокусе. Архитектура под Apple, Google и email; в фазе 1 реализуется минимум, нужный для приватных данных (см. §9) | пользователь |
| Apple Developer | Аккаунта нет. Тестовые сборки: Expo Go и Android APK через EAS; TestFlight позже | пользователь |
| Старт | Лендинг считается готовым, начинаем приложение | пользователь |

## 3. Технологии

| Слой | Выбор | Почему |
| --- | --- | --- |
| Фреймворк | Expo SDK 58, React Native, TypeScript strict | Один код на iOS и Android, нативная камера, тот же язык и инструменты, что у лендинга |
| Навигация | expo-router (файловые маршруты, табы, нативные form sheets) | Вложенные табы с сохранением состояния, deep links для будущих приглашений |
| Данные | `@supabase/supabase-js`, `@tanstack/react-query` | Серверное состояние с кэшем и повторами; никакой собственной синхронизации |
| Хранилище сессии | `expo-secure-store` + `@react-native-async-storage/async-storage` по официальному адаптеру Supabase | Лимит Keychain ~2 КБ меньше размера сессии |
| Картинки | `expo-image-picker`, `expo-image-manipulator`, `expo-image` | Съёмка, выбор нескольких фото, сжатие до загрузки, кэш при показе |
| Анимация | `react-native-reanimated` | Дыхание кошки, подсказки; уважает reduce motion |
| Валидация | `zod` | Та же библиотека, что на лендинге; схемы форм и ответов RPC |
| Тесты | `jest-expo`, `@testing-library/react-native`; SQL‑тесты RLS на локальном Supabase | Юнит и компонентные тесты без устройства; политики доступа проверяются двумя пользователями |
| Сборки | EAS Build: Android APK (internal distribution), iOS simulator build; Expo Go для ежедневной разработки | Без Apple Developer аккаунта TestFlight недоступен |

Не используем в фазе 1: LLM, распознавание одежды, погоду, офлайн‑очередь
записи, push‑уведомления. Для каждого в схеме есть место (§8, §13).

## 4. Структура репозитория

```
vivie-club/
  package.json            # npm workspaces: apps/*, packages/*
  apps/
    web/                  # лендинг Next.js, переезжает целиком (app/, components/, content/, lib/, tests/, public/, конфиги)
    mobile/               # приложение Expo
      app/                # маршруты expo-router
      src/
        theme/            # tokens.ts (темы purple и paper), typography.ts
        ui/               # Button, Card, Chip, Field, Sheet, EmptyState, Toast
        features/
          closet/         # экраны и хуки инвентаря
          locations/
          intake/         # добавление вещей
          outfits/
          cat/            # маскот и помощник
          onboarding/
          auth/
        data/             # supabase client, репозитории, query keys
        lib/              # чистые функции: фильтры, поиск, intent matching
      assets/             # стикеры кошки (копия из packages/brand), иконки
      __tests__/
  packages/
    db/                   # типы, сгенерированные `supabase gen types`, и zod‑схемы доменных сущностей
  supabase/
    migrations/           # 0001_waitlist.sql (уже есть) + миграции приложения
    config.toml           # для `supabase start` локально
  docs/
```

Почему `apps/mobile`, а не `app`: и Next.js, и expo-router резервируют папку
`app/` под маршруты. Папка `app/app/` путала бы и людей, и инструменты.

Переезд лендинга: `git mv` всех файлов лендинга в `apps/web`, корневой
`package.json` становится манифестом workspaces, в Vercel меняется
Root Directory на `apps/web`. Поведение лендинга не меняется, его тесты
должны проходить без правок, кроме путей в конфигах.

Общий код между web и mobile ограничен `packages/db`. Общую UI‑библиотеку
не делаем: платформы разные, второго потребителя у компонентов нет.

## 5. Визуальная система

Токены из брифа, раздел 3. Файл `src/theme/tokens.ts` экспортирует объект
темы; активная тема одна, вторая (`paper`, палитра лендинга) лежит рядом
для сравнения и переключается одной константой.

| Токен | purple | paper (лендинг) |
| --- | --- | --- |
| primary | `#7654B4` | `#111111` |
| primaryStrong | `#49316E` | `#111111` |
| primarySoft | `#EEE8F8` | `#f3efe9` |
| background | `#FAF9F7` | `#f7f7f4` |
| surface | `#FFFFFF` | `#ffffff` |
| text | `#242126` | `#111111` |
| textSecondary | `#77717A` | `rgba(17,17,17,.6)` |
| border | `#E8E4EA` | `rgba(17,17,17,.22)` |
| danger | `#B4323A` | `#7a1028` |
| accent | `#7654B4` | `#ff4f91` |

Типографика: Instrument Serif 400 для заголовков экранов и крупных цифр,
Space Grotesk 400/500/600 для интерфейса (это «существующий sans лендинга»
из брифа), IBM Plex Mono 500 для мелких технических меток (категория,
счётчики). Шрифты подключаются через `expo-font` из файлов в `assets/fonts`.
Размер основного текста 16, вторичного 14, меток не меньше 12.

Формы: радиус 12 у карточек и полей, 999 у чипов, рамка 1px `border`,
без смещённых теней лендинга (в purple‑теме), мягкая тень только у sheets.
Фиолетовый только на первичных действиях, выбранных состояниях и активном
табе. Фон экрана всегда `background`, карточки `surface`.

Тон текстов по брифу: «Your wardrobe», «Add clothes», «Where is this item?».
Язык интерфейса английский. Никаких слоганов.

## 6. Навигация и карта экранов

Нижняя панель, пять пунктов, иконка + подпись, safe area снизу:
`Home | Closet | Plan | Style | Friends`.

Plan, Style и Friends в фазе 1 показывают честный экран‑заглушку:
короткое описание, что здесь появится, без кнопок и без выдуманных данных
(бриф запрещает «pretend a recommendation exists»). В Plan есть одна
рабочая ссылка «Saved outfits», потому что сохранение аутфитов входит в
фазу 1.

```
(onboarding)/
  welcome            Кошка, заголовок, «Get started» / «Explore first»
  preferences        3 вопроса, каждый можно пропустить
  first-location     «Where would you like to start?» + своё название
  first-clothes      Take a photo / Choose from photos / Capture several together / Add manually / Skip
(tabs)/
  home               Приветствие, селектор текущего места, сводка, «Add clothes», недавние, кошка
  closet/
    index            Сетка, поиск, фильтры, переключатель места
    item/[id]        Детали, фото, место, статус, действия
    item/[id]/edit   Форма редактирования
    snapshot/[id]    Групповой снимок, место, заметка, «Add item from this photo»
    locations        Список мест, создание, переименование, удаление с переносом вещей
  plan/
    index            Заглушка + «Saved outfits»
    outfits          Список сохранённых аутфитов
    outfit/[id]      Просмотр и редактирование
    outfit/new       Сборка аутфита из доступных вещей
  style/index        Заглушка
  friends/index      Заглушка
(modals, form sheets)
  intake/choose      Способ добавления (A, B, C, см. §7)
  intake/review      Проверка карточки перед сохранением (одна или очередь)
  item/move          «Move to…» со списком мест
  cat                Панель помощника
  settings           Аккаунт, Help (повтор тура, статьи), удаление данных
```

Шапка каждого таба содержит только вторичные действия: профиль/настройки на
Home, поиск на Closet. Состояние таба сохраняется при переключении.

## 7. Добавление одежды

Фаза 1 реализует три способа из четырёх. Способ D (фото покупки) не
отдельный поток: это способ A с полем источника `shopping`, поэтому входит
бесплатно. Автоопределение категории и цвета в фазе 1 отсутствует,
пользователь выбирает вручную. Интерфейс не обещает распознавания.

**A. Одна вещь.** Камера или одно фото из галереи. Фото сжимается до
1600 px по длинной стороне, JPEG 0.8. Экран проверки: превью, название
(необязательно; по умолчанию пустое, в сетке показывается категория),
категория (обязательно, 8 значений из брифа), цвет (необязательно), место
(по умолчанию текущее). Кнопка «Save». Загрузка фото и запись строки идут
одной операцией с индикатором; при ошибке карточка остаётся на экране с
«Retry».

**B. Групповой снимок.** Одно фото ящика, чемодана, вешалки. Сохраняется как
`snapshot` с местом и заметкой. В Closet снимки показываются отдельной
полкой внутри места. Со страницы снимка можно создать вещь (способ A без
камеры: фото вещи не требуется, в карточке ссылка на снимок). Текст на
экране прямо говорит: «Items on this photo aren't searchable until you add
them one by one».

**C. Пакетный импорт.** Выбор до 20 фото из галереи. Очередь карточек
проверки: одна за другой, общий прогресс «3 of 12», «Skip this photo».
Сжатие и загрузка идут асинхронно, пока пользователь заполняет следующую
карточку. Закрытие очереди сохраняет уже подтверждённые вещи, остальные
отбрасываются с подтверждением.

Во всех способах пользователь может начать с одной‑двух вещей; пустые
состояния подталкивают, но ничего не требуют.

## 8. Модель данных

Новая миграция `0002_wardrobe.sql`. Все таблицы в `public`, у всех RLS
включён, все политики сводятся к `owner_id = auth.uid()` на select, insert
(with check), update, delete. `owner_id` имеет default `auth.uid()`, поэтому
клиент его не передаёт. Триггер `set_updated_at` на таблицах с `updated_at`. Порядок создания в
миграции: `locations`, `profiles`, `snapshots`, `items`, `item_images`,
`outfits`, `outfit_items` (ссылка `items.source_snapshot_id` требует, чтобы
`snapshots` уже существовала).

```sql
profiles        id uuid pk references auth.users on delete cascade,
                display_name text, onboarding_completed_at timestamptz,
                current_location_id uuid references locations on delete set null,
                preferences jsonb not null default '{}',   -- ответы онбординга
                created_at, updated_at
                -- строка создаётся триггером на auth.users insert

locations       id uuid pk, owner_id uuid not null default auth.uid(),
                name text not null check (length(name) between 1 and 60),
                kind text not null check (kind in ('wardrobe','suitcase','room','storage','other')),
                sort_order int not null default 0, created_at, updated_at
                unique (owner_id, name)

items           id uuid pk, owner_id, location_id uuid references locations on delete set null,
                name text not null default '',
                category text not null check (category in
                  ('tops','bottoms','dresses','outerwear','shoes','bags','accessories','other')),
                subcategory text, primary_color text, colors text[] not null default '{}',
                seasons text[] not null default '{}' , material text, brand text,
                availability text not null default 'available'
                  check (availability in ('available','packed','left_behind','unavailable')),
                source text not null default 'photo' check (source in ('photo','gallery','batch','snapshot','shopping','manual')),
                source_snapshot_id uuid references snapshots on delete set null,
                purchased_on date, notes text, tags text[] not null default '{}',
                favorite boolean not null default false, archived_at timestamptz,
                created_at, updated_at
                index (owner_id, location_id), index (owner_id, category), index (owner_id, created_at desc)

item_images     id uuid pk, item_id uuid not null references items on delete cascade,
                owner_id, storage_path text not null unique, width int, height int,
                sort_order int not null default 0, created_at

snapshots       id uuid pk, owner_id, location_id uuid not null references locations on delete cascade,
                storage_path text not null unique, width int, height int, note text,
                created_at

outfits         id uuid pk, owner_id, name text not null default '', notes text,
                created_at, updated_at

outfit_items    outfit_id uuid references outfits on delete cascade,
                item_id uuid references items on delete cascade,
                owner_id, sort_order int not null default 0, primary key (outfit_id, item_id)
```

Поиск в фазе 1: `ilike` по `name`, `brand`, `subcategory`, `tags` на
стороне клиента по уже загруженному списку (инвентарь одного пользователя
умещается в память; порог пересмотра: 2000 вещей). Серверный полнотекстовый
индекс не нужен.

Зарезервировано для фаз 2 и 3, в миграцию фазы 1 не входит:
`wear_history`, `outfit_calendar_entries`, `style_preferences`, `friends`,
`challenges`, `challenge_participants`, `challenge_submissions`,
`assistant_conversations`, `assistant_actions`. Все они ссылаются на
`items`/`outfits`/`profiles` по uuid, поэтому ничего в фазе 1 менять не
придётся.

Удаление аккаунта: RPC `delete_my_account()` (security definer) удаляет
строку `auth.users`, каскад снимает остальное; объекты Storage удаляет
клиент перед вызовом, а оставшиеся подчищает еженедельный SQL‑джоб по
префиксам без владельца (в фазе 1 достаточно клиента + документированного
ручного запроса). Экспорт данных: фаза 2, в настройках пункта нет.

## 9. Аутентификация и приватность

Фаза 1 реализует два механизма Supabase Auth без сторонних консолей:

- **Анонимная сессия** при первом запуске (`signInAnonymously`). Пользователь
  сразу получает `auth.uid()`, RLS работает, онбординг идёт без формы входа.
- **Email OTP** (6‑значный код) в настройках: «Save your wardrobe to an
  account». Вызов `linkIdentity`/`updateUser` превращает анонимного
  пользователя в постоянного, данные сохраняются. После этого «Log out» и
  повторный вход тем же email возвращают гардероб (сценарий QA 11).

Apple и Google: добавляются позже через тот же механизм связывания
идентичностей; для них нужны Apple Developer аккаунт и Google Cloud
консоль. В коде фазы 1 предусмотрены только кнопки‑слоты за фича‑флагом,
по умолчанию скрытые.

Приватность по брифу (раздел 15):

- Bucket `wardrobe` приватный. Путь объекта `{owner_id}/items/{item_id}/{image_id}.jpg`
  и `{owner_id}/snapshots/{snapshot_id}.jpg`. Политики `storage.objects`:
  все операции только если `(storage.foldername(name))[1] = auth.uid()::text`.
- Показ через `createSignedUrls` пачкой на список, срок 1 час, URL кэшируются
  в react-query с тем же сроком.
- В приложении только `EXPO_PUBLIC_SUPABASE_URL` и publishable key. Service
  role остаётся на сервере лендинга.
- Удаление вещи, снимка, места, аутфита и аккаунта требует подтверждения.
  Удаление вещи даёт Undo 5 секунд (мягкое удаление через `archived_at`,
  физическое удаление по таймеру).
- GPS не запрашивается. Разрешения: камера и галерея, только в момент
  действия.

## 10. Кошка‑помощник

Персонаж тот же, что на лендинге: стикеры из `public/brand/stickers`
копируются в `apps/mobile/assets/cat/`. Используемые позы:
`cat.sleeping` (покой на Home), `cat.wave-heart` (проснулась),
`cat.question` (не поняла запрос), `cat.idea` (подсказка), `cat.boxes`
(места хранения), `cat.hanger` (добавление). Перерисовки нет.

Покой: кошка в нижней части Home над панелью, медленное «дыхание»
(scale 1.00→1.02, 4 с, Reanimated), раз в 10–20 с короткое движение.
При включённом reduce motion статична. Тап с областью не меньше 48 pt.

Нажатие: кошка меняет позу, снизу открывается form sheet с заголовком
«Hi! What can I help you with?», пятью быстрыми действиями и полем ввода.

Фаза 1 без LLM. Поле ввода работает через детерминированный `matchIntent()`
по ключевым словам и синонимам (чистая функция, покрыта тестами). Интенты
и действия:

| Интент | Что делает |
| --- | --- |
| add | Открывает `intake/choose` |
| find `<слова>` | Открывает Closet с заполненным поиском и фильтрами по распознанным категории/цвету |
| where | Показывает сводку: места и количество вещей в каждом, тап ведёт в место |
| plan outfit | Открывает `outfit/new` |
| move `<слова>` | Открывает Closet в режиме выбора с подсказкой «Pick an item to move» |
| how / help | Открывает поиск по статьям Help (10–15 коротких статей в JSON) |
| нераспознано | «I can help with adding, finding and moving clothes. Try one of these:» + быстрые действия. Никаких догадок |

Помощник не меняет данные сам: он только открывает нужный экран с
предзаполнением. Поэтому «не утверждать, что действие выполнено» соблюдается
по построению. Для фазы 2 в `features/cat` оставлен интерфейс
`AssistantTool { name, schema, run }`, чтобы подключить structured tool calls
без переписывания панели.

## 11. Онбординг и подсказки

Пять шагов из брифа (раздел 7). «Explore first» на welcome сразу ведёт на
Home с пустым состоянием. Каждый шаг можно пропустить, прогресс «2 of 4»
в шапке. Ответы preferences пишутся в `profiles.preferences`.

Тур по интерфейсу после первого попадания на Home: шесть подсказок
(Home, Closet, Plan, Style, Friends, кошка), по одной за раз, с
подсветкой реального элемента, «Next» / «Skip», счётчик. Факт прохождения
хранится в `profiles.onboarding_completed_at`; повтор из Settings → Help.
Подсказки не блокируют интерфейс целиком: затемнение с вырезом, тап мимо
закрывает тур.

## 12. Состояния и ошибки

У каждого списка четыре состояния: загрузка (скелет), пусто (текст из
брифа + одно действие), ошибка (сообщение + «Retry»), данные. Все мутации
показывают индикатор на кнопке, успех подтверждается тостом, ошибка
остаётся на экране с повтором. Без сети: react-query отдаёт кэш на чтение,
запись отвечает «You're offline. Try again when you're back online».
Тихих отказов нет: любая ошибка Supabase превращается в тост.

## 13. Границы фазы 1

Вне объёма, явно: погода, календарь, рандомайзер, история носки,
рекомендации, друзья, челленджи, уведомления, LLM‑чат, распознавание
одежды и фона, вход через Apple/Google, экспорт данных, офлайн‑запись,
веб‑версия приложения.

## 14. Тестирование

- Чистые функции (`lib/`): фильтры, поиск, сортировка, `matchIntent`,
  машина онбординга, валидация аутфита: юнит‑тесты Jest.
- Репозитории (`data/`): интерфейс + in‑memory реализация для тестов и
  Supabase‑реализация, по образцу `lib/waitlist` на лендинге.
- Экраны: `@testing-library/react-native` с in‑memory репозиториями:
  пустые состояния, добавление вещи, перенос между местами, тур.
- БД: скрипт `supabase/tests/rls.test.sql` на локальном Supabase: два
  пользователя, второй не видит и не меняет данные первого, Storage не
  отдаёт чужой путь.
- Ручная проверка 12 сценариев QA из брифа (раздел 17) на iPhone SE‑размере
  и большом Android перед закрытием фазы.

## 15. Сборки и окружения

- Разработка: `npx expo start` в `apps/mobile`, Expo Go на телефоне,
  локальный Supabase (`supabase start`) или dev‑проект в облаке.
- Переменные: `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
  `EXPO_PUBLIC_THEME` (`purple` по умолчанию, `paper` для сравнения).
- Тестовые сборки: EAS `preview` профиль, Android APK по ссылке, iOS
  simulator build. TestFlight после появления Apple Developer аккаунта.
- Продакшен‑Supabase один на лендинг и приложение; миграция `0002`
  накатывается тем же путём, что и `0001` (SQL editor или `supabase db push`).

## 16. Риски и открытые вопросы

- Переезд лендинга в `apps/web` меняет Root Directory в Vercel; до смены
  настройки деплой упадёт. Делается одним коммитом и сразу проверяется
  preview‑деплоем.
- Анонимные пользователи, не привязавшие email, теряют гардероб при
  удалении приложения. Home показывает ненавязчивое напоминание после
  5 добавленных вещей.
- Сравнение палитр: тема `paper` в приложении повторяет цвета лендинга,
  но не его жёсткие рамки и тени; если Aisha выберет paper, потребуется
  отдельный проход по формам.
