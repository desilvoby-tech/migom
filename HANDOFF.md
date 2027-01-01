# desilvo — HANDOFF

Маркетплейс услуг мастеров по всей Беларуси (аналог redsale.by / youdo / kabanchik). Сайт: https://desilvo.by, кабинет: /app.html. Телефон: +375 (25) 616-01-36. Telegram-бот: @desilvo_bot.

## Что сделано
- Главная (index.html):
  - лента заданий, быстрая форма (Supabase + FormSubmit на почту);
  - «Топ исполнителей» (без демо-анкет), «Последние отзывы» (секция скрыта, пока отзывов нет);
  - FAQ, ссылки на SEO-страницы и «Цены».
- Кабинет (app.html, SPA на hash-роутинге):
  - вход по телефону, код приходит в Telegram; запасной вход по ссылке на email; кнопка Google появляется сама, когда провайдер включён в Supabase;
  - создание задания: 10 категорий с вопросами, можно без входа;
  - лента заданий мастера, отклики, выбор мастера (после выбора открываются контакты), чат с realtime, отметка «выполнено», комиссия;
  - отзывы только после выполненного заказа, ответ мастера;
  - регистрация исполнителя (#reg, 5 шагов) и редактор анкеты: цены от–до, портфолио до 30 фото, опыт, образование, налоговый статус и УНП;
  - публичная анкета (#m-<id>), каталог (#masters, `#masters/<услуга>/<город>`, сортировки; демо-анкеты в конце);
  - админка;
  - свой title вкладки у каждого раздела.
- Telegram-уведомления: мастерам, клиентам, админу.
- SEO:
  - /uslugi/ — 84 страницы «услуга + город» (12 × 7) и хаб;
  - /ceny — цены от–до по анкетам, считаются на лету;
  - sitemap.xml, robots.txt.
- Логотип «клякса-часы»: logo.svg, favicon.svg, favicon-32.png, apple-touch-icon.png, og.png.
- Демо-наполнение: 19 примеров анкет по всем категориям.
  - Флаг `is_demo` в masters и profiles, пометка «Пример анкеты» в каталоге, анкете и на SEO-страницах.
  - Без отзывов, рейтинга, заказов и значков проверки; телефон +375290000000.
  - Удалить все демо-анкеты одним запросом: `delete from auth.users where id in (select id from profiles where is_demo);` (каскадом удалятся profiles и masters).

## Структура (репозиторий desilvoby-tech/migom, ветка main)
- index.html — главная (CSS и JS внутри).
- app.html — кабинет (около 88 КБ, весь JS в последнем `<script>`). Основные функции:
  - `route()`, `vLogin`, `vMe`;
  - мастер: `tMaster`/`tFeed`/`tOffers`/`tJobs`/`tRevs`, `openChat`;
  - задания: `vNew`/`drawNew` (категории в `WCATS`), `vTasks`;
  - анкеты: `vReg`/`drawReg`, `profileEditor`, `vMaster`, `vMasters`;
  - `vAdmin`.
  - Мусор: `vMasterOld`, `vLoginOld`, `masterForm`, `bindMF` — не используются.
- config.js — `window.MIGOM={url,key}` (publishable-ключ, публичный).
- uslugi/*.html — SEO-страницы; s.css — их стили; p.js — живой список мастеров, логотип и favicon.
- ceny.html — страница цен (категории внутри).
- schema.sql — устаревшая первая схема. Актуальная схема — в Supabase.
- Генератор SEO-страниц: claude/gen-uslugi.js в проекте claude.ai «ДЕСИЛВО».

## Как выкладывать
- GitHub Pages из main, домен desilvo.by (DNS у active.by, HTTPS включён). Коммит появляется на сайте через 1–2 минуты.
- gh CLI в облаке не авторизован, поэтому правки идут через web-редактор GitHub в Chrome:
  1. Скачать raw-файл, сделать замены строк с проверкой «нашлось ли».
  2. Вставить текст ClipboardEvent paste в `.cm-content`.
  3. Нажать «Commit changes…», затем «Commit changes».
- Новые и бинарные файлы: страница /upload/main/<папка> + DataTransfer в input[type=file]. PNG можно рисовать прямо на canvas.
- SQL: Supabase SQL Editor → `monaco.editor.getModels()[0].setValue(sql)` → Run. Скрипт выполняется одной транзакцией. Предварительно поставить `translate=no`, иначе ломается.
- Проверка синтаксиса: curl raw → последний `<script>` → `node -e "new Function(src)"`.

## База (Supabase, ref cnrvmcwvxpwdxduwifed)
- Таблицы:
  - profiles — role, name, phone, city, tg_chat_id, tg_code, unp, full_name, is_demo;
  - masters — анкета, флаги проверок, рейтинг и счётчики, jsonb prices/works/education/work_history/achievements, tax_status/verified_tax, is_demo;
  - requests — new / assigned / done / cancelled;
  - offers, reviews (unique request_id), messages, notify_log, login_codes, tg_phones.
- Безопасность:
  - RLS на всех таблицах;
  - security definer: is_admin, is_active_master, request_is_open, choose_master, mark_done, recalc_rating;
  - guard-триггеры guard_master/guard_request/guard_review, обход через `migom.bypass`;
  - column grants: masters.telegram_chat_id скрыт.
- Views: open_requests, public_tasks.
- Storage: бакет `works` (public, 5 МБ, папка = uid).
- Edge function `tg` (verify JWT выключен):
  - вебхук бота, `?setup=1` переустанавливает вебхук;
  - login_start/login_check, phone_start/phone_verify (OTP в Telegram);
  - pg_net-триггер notify_tg.
- Секрет TELEGRAM_BOT_TOKEN — в Supabase Secrets. Админ — desilvo.by@gmail.com.

## Ключевые решения
- Бесплатный стек: GitHub Pages + Supabase free + Telegram (без SMS и Viber).
- Безопасная сделка и онлайн-оплата не нужны, комиссия учитывается вручную.
- Контакты клиента открываются только после выбора мастера. Отзыв — только по выполненному заказу. Никаких фейковых отзывов и рейтингов.
- Секреты и ключи вводит сам владелец.

## Вход через Google — что сделать владельцу
1. Google Cloud Console → APIs & Services → Credentials → Create OAuth client ID (Web application).
2. Authorized redirect URI: https://cnrvmcwvxpwdxduwifed.supabase.co/auth/v1/callback
3. Supabase → Authentication → Sign In / Providers → Google: вставить Client ID и Secret, включить.
4. Supabase → Authentication → URL Configuration: Site URL https://desilvo.by, добавить https://desilvo.by/app.html в Redirect URLs.
5. Кнопка «Войти через Google» появится на странице входа автоматически.

## Что осталось
- Работа с заявками: шаблоны откликов, «временно не брать заявки», статистика мастера, настройки уведомлений, отзывы о клиентах.
- Деньги: баланс, счета на комиссию, ЕРИП.
- Прописать og:image и favicon в HTML SEO-страниц (сейчас вставляются через p.js) и пересобрать их.
- Добавить sitemap в Google Search Console и Яндекс Вебмастер.
- Реальная почта в подвале (info@desilvo.by — заглушка).
- Владельцу проверить вживую вход по телефону и уведомления бота.
- Удалить демо-анкеты, когда появятся реальные мастера.

## Обновления 17–18.11.2026
- Деплой: сервер 45.87.219.12 каждые 5 минут забирает main (`/usr/local/bin/site-sync desilvo migom …`) в /var/www/desilvo.by и подменяет адрес Supabase на api.desilvo.by. GitHub Pages для desilvo.by не используется.
- masters.work_modes text[] — формат работы («Выезжаю к клиенту», «Работаю у себя», «На объекте заказчика», «Онлайн»): регистрация, редактор анкеты, профиль, фильтр каталога.
- Каталог: поиск по имени/услугам/описанию (клиентский, по 100 загруженным анкетам).
- Админка: вкладка «Сводка» (по умолчанию) со счётчиками и одобрением анкет, вкладка «Переносы анкет» (public.rs_imports, чтение только для is_admin()). Непроверенные анкеты первыми во вкладке «Мастера».
- Админка → «Переносы анкет» → «Перенести анкету с Яндекса»: JSON без `id` сам создаёт карточку (`admin_import_master`) и сразу заполняет её. Повторная вставка обновляет ту же карточку по ссылке на профиль. С `id` работает как раньше.
- Триггер tg_master_ins на masters → событие masters:insert → бот пишет админам о новой анкете на проверке.
- Главная: лента — только открытые задания за 30 дней. Новая страница /bezopasnost.
- Перенос анкет с redsale/Onliner/Kufar через @desilvo_bot — см. код функции tg на сервере (/opt/sb-desilvo/volumes/functions/tg/index.ts).

## Обновление 19.11.2026 — анкеты мастеров с досок объявлений
- masters.imported — анкета создана админом по объявлению с доски (с согласия мастера) и ещё не забрана. FK masters.id → profiles снят (вместо него триггер masters_profile_deleted на profiles); все FK на masters(id) теперь ON UPDATE CASCADE.
- public.master_imports (только через функции админа): source, source_url, chat_url, seller_name, phone, code (6 цифр), claimed_by/claimed_at. claim_attempts — лимит 10 попыток кода в час.
- RPC (security definer): admin_import_master(p jsonb) → uuid (поля masters + _source/_source_url/_chat_url/_seller_name/_phone), admin_update_master(p_id, p), admin_master_private(p_id, p), admin_imported_masters() → jsonb, admin_claim_code(p_id) → код, claim_master(p_code) → {ok, error|id}. Обход guard-триггеров: set_config('migom.bypass','on') через ds_bypass_val().
- Политика storage works_admin_all: админ пишет в любую папку бакета works.
- app.html: блок «Есть код от Десилво?» (кабинет без анкеты и 1-й шаг #reg), в админке «Мастера» — пометка «Перенесена, не забрана» и кнопка «Передать мастеру (код)», в публичной анкете — пометка о переносе. window.dsImport = {create, update, code, setPrivate, list} для плановой задачи.
- SQL выполняется через Studio api.desilvo.by (basic auth владельца): POST /api/platform/pg-meta/default/query {query}. Скрипт: claude/desilvo-import.sql в проекте «ДЕСИЛВО».

## Обновление 30.11.2026
- Кабинет мастера и публичная анкета переделаны в стиле redsale (верхняя полоса, меню с иконками, аватар-меню; анкета с меню-якорями и кнопкой «Связаться»). «Ваши данные» мастера — во вкладке «Настройки».
- Демо-анкеты скрыты с сайта: каталог (`.eq("is_demo",false)`), SEO-страницы (uslugi/p.js), публичная анкета (видна только админу). Из базы удалить: `delete from auth.users where id in (select id from profiles where is_demo);`
- tools/tg-master-messages.ts — шаблоны Telegram-сообщений мастеру (новый заказ, сообщение клиента/менеджера, заказ закрыт) для функции tg на сервере; ещё не подключены.
- Кабинеты разделены: `#me` — кабинет клиента, `#pro` (и `#pro/<раздел>`: feed, jobs, offers, msgs, form, set, pay, revs, stat, help) — кабинет исполнителя. Переключатель «Кабинет клиента / Кабинет исполнителя» показывается только тем, у кого есть анкета мастера. Без анкеты `#pro` ведёт на `#reg`. Вход с ролью «Я исполнитель» открывает `#pro`.
- Телефон: шапка с значком профиля (меню как у redsale) и ☰ — mhead.js; нижние кнопки — bbar.js. Оба подключаются из config.js.
- Вход по телефону: код только в Telegram (@desilvo_bot). План на потом: если номер не привязан к Telegram — код через A1 «Смарт-рассылка» (Viber, при недоставке SMS); нужен договор A1 на ИП, имя отправителя «desilvo», ключ API в настройках функции tg на сервере.

## Обновление 30.11.2026 (вечер, проект ADMIN)
- Ошибка «requests_client_id_fkey»: у аккаунта, вошедшего через Google, не было строки в profiles → задание не публиковалось, «Сохранить» в кабинете ничего не писал. В load() теперь создаётся недостающая строка profiles (insert {id}), сохранение «Ваши данные» — update, при 0 строк insert; при FK-ошибке публикации — создание профиля и повтор. Если RLS не разрешает insert в profiles — нужен триггер on auth.users и досоздание строк (SQL ещё не выполнен: нужен вход в Studio api.desilvo.by).
- phone.js: все input[type=tel] (кроме входа .lg-f) → +375 (XX) XXX-XX-XX, коды 25/29/33/44/15/16/17/21/22/23; неверный номер — подсказка под полем и блок отправки. window.dsPhone {normalize, valid, check}.
- addr.js: подсказки «Район, улица» — районы 20 городов (window.dsDistricts) + улицы из Nominatim (CSP connect-src дополнен). Поля #waddr↔#wcity, #o-addr↔#o-area, любые input[data-addr="<id города>"].
- Мастер заявки: у «Ремонт техники» убран общий вопрос «Что случилось» — шаг вариантов называется «Что случилось?» (у остальных «Что нужно сделать?»), варианты под услугу, марки под направление. Шаг «Выберите услугу» — пустое поле с подсказкой, ничего не выбрано заранее. Поля и чипы компактнее (класс .wz).
- Кабинет: кнопка «Я подключил» убрана — Telegram и способы входа проверяются сами (autoCheck). «Найти задания» скрыто у тех, у кого нет анкеты мастера (body.is-master).
- config.js?v=20261130 в app/index/ceny/politika.

## Обновление 27.12.2026 — страницы мелких работ и ориентиры цен
- tools/gen_uslugi_goroda.py: страницы «услуга + город» (7 городов × все услуги, метка <!--xt-city-->), страницы городов /uslugi/v-gomel и т. п., keywords. Без исполнителей в городе — noindex, снимает gen_masters.py; открытые страницы он же кладёт в sitemap-masters.xml. Порядок: gen_uslugi_extra → gen_uslugi_goroda → gen_uslugi_ceny.
- tools/gen_uslugi_ceny.py + tools/uslugi_ceny.txt: таблицы «Виды работ и цены» на всех страницах /uslugi/ (блок <!--xt-tab-->); цена без источника - «по запросу». Новую цену вписать в uslugi_ceny.txt и запустить скрипт из корня.
- tools/gen_uslugi_extra.py + tools/uslugi_extra.txt: 31 услуга каталога, у которой не было страницы, 43 отдельные работы (замена унитаза, сборка кухни…), 9 недостающих разделов r-*, ссылки в разделах и на /uslugi/, ориентиры цен на /ceny. Менять тексты и цены — в uslugi_extra.txt, затем запустить скрипт.
- Цены — ориентир по открытым прайсам исполнителей в Гомеле; на страницах ремонта техники — пример из прайса kepler.by (словарь KEPLER в скрипте). Чужие тексты не копировать.
- Страницы «услуга + город» для новых услуг не создавались: без исполнителей в городе они всё равно закрыты от поиска.

## Обновление 28.12.2026 — раздел «Документы» в кабинете исполнителя
- `#pro/docs` (tDocs в app.html): статусы и подтверждение телефона (бот), паспорта, ИП/самозанятости/юрлица; дипломы ведут в «Анкету». На вкладках «Новые» и «Анкета» — напоминание, если что-то не подтверждено (docBanner).
- Заявка = строка в complaints (reason «Запрос: проверка паспорта» / «Запрос: проверка ИП или налогового статуса»). Админ видит её в «Жалобах», отметки «Паспорт проверен» и «УНП проверен» ставит в «Исполнители», затем «Разобрано».
- Фото паспорта на сайт не загружаются: бакет works публичный.

## Обновление 01.01.2027 — сообщение исполнителю через бота
- Админка → «Исполнители» → «Написать в Telegram» (кнопка есть, если у исполнителя подключён @desilvo_bot). Действие `admin_message` функции tg, только для profiles.role=admin; ответ исполнителя бот пересылает администраторам.
- Установка на сервере: `curl -sL https://raw.githubusercontent.com/desilvoby-tech/migom/main/tools/tg-admin-msg.sh | bash` (делает копию и сама откатывается при ошибке).
