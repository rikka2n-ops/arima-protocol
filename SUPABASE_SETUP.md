# Настройка Supabase для ARIMA

Эта инструкция создаёт один закрытый облачный профиль на аккаунт. Почта/пароль обрабатываются Supabase Auth; приложение хранит только UUID владельца и JSON прогресса. Пользователям не показывается форма выбора сервера. Адрес вашего проекта и публичный Publishable key задаются владельцем в `arima-config.js`.

## 1. Создайте Supabase-проект

1. Откройте [Supabase Dashboard](https://supabase.com/dashboard) и создайте проект.
2. Сохраните пароль базы в менеджере паролей. Он не нужен приложению и его нельзя добавлять в исходники.
3. После создания откройте **Project Settings → API Keys** (или панель **Connect**) и скопируйте **Project URL** и **Publishable key** (`sb_publishable_...`). Эти значения будут находиться в публичном клиентском коде. Это ожидаемо: они не являются секретом.

## 2. Создайте закрытое хранилище состояния

В проекте откройте **SQL Editor → New query** и выполните:

```sql
create table public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  schema_version integer not null,
  revision bigint not null default 0,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_state enable row level security;
revoke all on table public.user_state from anon, public;

grant select, insert, update, delete
on public.user_state to authenticated;

create policy "Users can access only their own state"
on public.user_state
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
```

Политика проверяет владельца на чтении, вставке, изменении и удалении. У каждой строки один владелец `user_id`; пользователь не может прочитать строки другого аккаунта. Не добавляйте публичные (`anon`) права на эту таблицу.

## 3. Включите email-вход и безопасные письма

1. В **Authentication → Sign In / Providers** включите Email и email+password.
2. Включите подтверждение email.
3. В **Authentication → URL Configuration** поставьте Site URL — точный адрес опубликованного PWA-сайта (например `https://ваш-домен/`). Добавьте этот же адрес в Redirect URLs. После появления домена обновите настройки на production-адрес.
4. Для production настройте свой SMTP в **Authentication → SMTP Settings**. Встроенная отправка подходит только для разработки и имеет ограничения.
5. Оставьте защиту от слабых/утекших паролей включённой. Пользовательские пароли хранит и проверяет Supabase Auth; приложение их не сохраняет.

Ссылки подтверждения и восстановления пароля ведут на Site URL. Поэтому сначала опубликуйте PWA по HTTPS, затем задайте этот адрес в Authentication.

## 4. Включите уведомления устройств

Откройте **Database → Publications** и добавьте `public.user_state` в публикацию `supabase_realtime`. Приложение использует Realtime как уведомление, а данные всё равно повторно читает из базы с проверкой текущей сессии.

## 5. Привяжите приложение к вашему проекту

В `mobile/arima-config.js`, `electron/resources/app/arima-config.js` и `electron-build/arima-config.js` замените:

- `https://milqaoipteylbctohcuw.supabase.co` на Project URL;
- `sb_publishable_CaX3_JMIDnwrE4yIDfKAFQ_IwymGuNH` на Publishable key.

Это настройки владельца для сборки сайта и программы. Пользовательского пункта «Настроить Supabase» в интерфейсе нет. Изменённые файлы нужно развернуть/собрать заново.

**Не вставляйте `sb_secret_...`, `service_role`, JWT-секрет или пароль базы в `arima-config.js`, HTML, GitHub или Electron-программу.** Публичный Publishable key сам по себе не разрешает читать пользовательские данные: доступ ограничивают RLS и токен текущего аккаунта. Никогда не отключайте RLS для `user_state`.

## 6. Первый запуск и перенос прогресса

При первом входе приложение спросит, перенести ли текущий локальный прогресс в новый аккаунт. Если на устройстве уже есть данные аккаунта и локальная копия отличается, оно предложит выбрать одну из версий. Перед заменой создаётся локальная резервная копия. Последующие сохранения синхронизируются автоматически; поле `revision` позволяет обнаружить изменения с другого устройства, чтобы не перезаписать их незаметно.

В текущем приложении весь прогресс сохранён одним объектом. Поэтому `user_state.state` — JSONB-снимок этого объекта. Он включает профиль, звания, цели, задачи, привычки, настройки, историю и финансовые записи, которые сериализуются приложением. Изображения в JSON-состоянии заменяются приватными ссылками Storage после применения миграции `supabase/migrations/202612020002_arima_user_media.sql`. Она создаёт приватный bucket `arima-user-media` и политики владения по `auth.uid()`. Примените её в Supabase → SQL Editor; после этого картинки загружаются один раз и кэшируются в IndexedDB. Если миграция ещё не применена, приложение сохраняет прежнюю синхронизацию с изображениями внутри JSON и не теряет файлы.

Официальные разделы Supabase: [Email/password Auth](https://supabase.com/docs/guides/auth/passwords), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security), [API keys](https://supabase.com/docs/guides/getting-started/api-keys), [Realtime](https://supabase.com/docs/guides/realtime/subscribing-to-database-changes).






## Проект ARIMA Protocol

Project URL и Publishable key уже записаны в arima-config.js для PWA и двух сборок Electron. Secret key в клиентский код не добавлен. Email-вход и подтверждение почты включены. Таблица user_state создана с RLS, отдельными политиками чтения, вставки и изменения только своей строки и включена в Realtime публикацию. После публикации папки mobile на HTTPS добавьте адрес сайта в Authentication → URL Configuration: Site URL и Redirect URLs. Затем задайте этот адрес в redirectTo во всех трёх arima-config.js и перепубликуйте приложение.


## 7. Включите ARIMA ALLIANCE

Перед использованием раздела Альянс один раз примените миграцию `supabase/migrations/202612010001_arima_alliance.sql` в **Supabase → SQL Editor**. Она создаёт отдельные таблицы с включённым RLS и серверный RPC. Не отключайте RLS и не выдавайте клиенту права записи в эти таблицы. После применения откройте Альянс и проверьте, что профиль создаётся с выключенным поиском; пользователь включает видимость сам в настройках приватности.

## 8. Статистика друзей

Перед использованием вкладки «Статистика» в Альянсе примените миграцию `supabase/migrations/202612020001_arima_alliance_friend_stats.sql` через **Supabase → SQL Editor** после миграции ARIMA ALLIANCE. Она расширяет серверную карточку друга и выдаёт звание, чистые дни и названия правил привычек только друзьям, которым владелец отдельно разрешил видеть эти поля. Не открывайте прямой доступ к таблице `user_state`.

## 9. Уменьшите трафик изображений

Выполните `supabase/migrations/202612020002_arima_user_media.sql` через **Supabase → SQL Editor**. Bucket закрытый; имя файла начинается с ID текущего аккаунта, а политики запрещают читать или менять файлы другого пользователя. После публикации приложение переносит изображения в Storage при следующей синхронизации, а в JSON оставляет компактные ссылки. Существующие изображения не удаляются: при недоступном Storage сохраняется совместимый inline-путь.