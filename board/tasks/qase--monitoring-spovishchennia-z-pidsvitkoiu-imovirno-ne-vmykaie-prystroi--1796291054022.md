---
title: Monitoring: сповіщення з підсвіткою, імовірно, не вмикає жодного пристрою
project: QASE
column: todo
created: 1796291054022
refine: ready
planner: t75
started: 1796745215723
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

З'ясувати на стенді, чи в релізній збірці Monitoring сповіщення з дією «Change LED Lighting» справді вмикає підсвітку на пристроях. Якщо ні — завести баг для розробників Monitoring з точною причиною; якщо так — вирішити, що робити з гілкою `master`, де проблема лишилась. Без цього сповіщення виглядає робочим, але свою дію (REQ-354 у специфікації) не виконує.

## Що я з'ясував

- Це перевірка на стенді і, за потреби, баг. Код я не змінюю. Стосується Monitoring, а не Murals.
- Як це працює зараз: перед підсвічуванням Monitoring питає в кожного пристрою, чи той уміє приймати підсвітку. Якщо відповіді нема — пристрій пропускається, і йому нічого не надсилається: [LightingAlertExecutor.cpp](<F:/Corsair_sources/Olympus/monitoring/Monitoring/src/bin/monitoring/LightingAlertExecutor.cpp>) (рядки 60–66 і 117). Те саме запитання «які властивості брати» зашите ще в [AlertActionExecutor.cpp](<F:/Corsair_sources/Olympus/monitoring/Monitoring/src/bin/monitoring/AlertActionExecutor.cpp>) (рядок 250, у задачі цього місця не було), [BusPropertyIds.h](<F:/Corsair_sources/Olympus/monitoring/Monitoring/src/lib/device_properties/BusPropertyIds.h>) (рядок 32), `JsonParsers.cpp` (69) і `PropertyGetter.cpp` (52) у тій самій папці `device_properties`.
- Де ламається на `master`: усе це питає стару властивість `cue.murals_support`. Device-manager прибрав її 08.11.2026 (коміт `570cbde4`, OL-7678): замість неї тепер `cue.frame_streaming_supported` («так/ні»). На гілках `master` і `v0.7` device-manager старої властивості вже нема, є лише тест, що перевіряє її відсутність. Monitoring бере тільки ті властивості, які сам пристрій назвав у своєму списку, тож стару він не отримає, вирішить, що підсвітку пристрій не підтримує, і нічого не надішле. Це висновок з читання коду, на стенді не перевірено.
- **Нове, чого не було в задачі.** У релізній гілці Monitoring `v0.4` це вже виправлено: коміт `d46e561` від 26.11.2026 «Rename cue.murals_support to cue.frame_streaming_supported» (усі місця читають нову властивість). У `master` (версія 0.5.0-master) цього коміту нема. Отже, найімовірніше, проблема лише в `master` (наступний випуск), а збірка з `v0.4` має працювати.
- Яка гілка Monitoring у релізі 0.7: ви підтвердили, що реліз — 0.7. Але Monitoring має власну нумерацію версій і гілки `v0.7` не має (на сервері лише `v0.1`–`v0.4` і `master`). Список компонентів iCUE Apps 0.7 ([v0.7.md](<F:/Corsair_sources/Olympus/docs/components/icue-apps/v0.7.md>)) Monitoring не містить. Найближча за часом гілка — `v0.4`: її відгалужено 26.11.2026, того самого дня `master` став 0.5, а `v0.7` інших репозиторіїв (murals, hub, device-manager) відгалужено 25–26.11. Тож, імовірно, у реліз 0.7 іде Monitoring 0.4, але прямого запису про це я не знайшов — на стенді варто глянути версію встановленого Monitoring (має бути 0.4.x).
- Не перевірено, у якому вигляді «так/ні» доходить шиною: у `v0.4` значення порівнюється з текстом `true` (Murals читає його як «так/ні»). Саме це підтвердить стенд.
- Гілки дивився в локальній копії репозиторію `monitoring` (остання зміна `v0.4` — 04.12.2026); свіжіших комітів на сервері могло з'явитися.
- Qase: smoke-кейс 116 «Smoke: Monitoring App – Alerts» створює дії всіх типів, але не перевіряє, що пристрої справді світяться. Кейси 647–654 (сьют 184, червоне сповіщення поверх Murals/Widgets) на цю підсвітку спираються; результатів їхніх прогонів я не дивився.
- Jira: інструментів для Jira в цій сесії нема, тому чи є вже тікет — не перевірено. Проєкт Monitoring у Jira — OMA (за `.jenkins-config.yaml`).
- Для чистої перевірки, імовірно, потрібен дротовий пристрій у звичайному режимі: у режимі енергозбереження чи по бездротовому з'єднанню потокова підсвітка може бути недоступна (властивість `cue.frame_streaming_unavailability_reasons`).
- Пов'язана задача: [Створити Аксептанс тести для Murals](<C:/Users/Gelios/.config/herdr-app/board/tasks/qase--stvoryty-akseptans-testy-dlia-murals--mx7b7rg6pa8c.md>), звідки цю проблему винесено.

## Кроки

1. На стенді з релізом 0.7 подивитися версію встановленого Monitoring: очікується 0.4.x (гілка `v0.4`). Якщо там 0.5 або «master» — реліз іде з `master`, і баг у релізі підтверджується за кодом. Результат записати в Progress.
2. Підготувати стенд: релізна збірка 0.7 і щонайменше один пристрій з потоковою підсвіткою (Leo, пристрій на Bragi або Xeneon), дротовий, у звичайному режимі. Через olympus-bus (лише читання) переконатися, що в нього `cue.frame_streaming_supported` = `true`.
3. Зробити знімок «до»: через olympus-bus (лише читання) прочитати список сповіщень Monitoring (`get_alerts`).
4. У Monitoring UI створити сповіщення: Create Alert → умова, яка вже виконується (щоб спрацювало одразу) → дія «Change LED Lighting», червоний колір → Save.
5. Подивитися, чи пристрої засвітилися червоним; зафіксувати результат (фото, відео або опис, назва пристрою, версія збірки). Якщо не світяться — подивитися лог Monitoring: чи є рядок «Sending alert frame to device» (де лежить лог на стенді, уточнити на місці).
6. Натиснути «Resume Normal Operation» (підсвітка має повернутися), потім видалити створене сповіщення і порівняти список із знімком з кроку 3.
7. Рішення за результатом:
   - на релізі **не світиться** → баг для розробників Monitoring: збірка, пристрій, кроки, очікування (REQ-354), факт, причина (Monitoring питає `cue.murals_support`, якої в device-manager більше нема);
   - на релізі **світиться** → окремий тікет «перенести виправлення `d46e561` з `v0.4` у `master`» (або «не потрібно», якщо ви так вирішите).
   Чернетку тексту готую в `docs/`, тікет заводите ви (див. питання).
8. Якщо є збірка Monitoring з `master` — повторити кроки 4–6 і на ній, щоб підтвердити висновок з коду. Результат і ключ тікета записати в Progress.

## Як перевірити, що готово

- [ ] У Progress записано версію Monitoring, яка стояла на стенді з релізом 0.7 (очікується 0.4.x з гілки `v0.4`).
- [ ] Є запис про прогін кроків 4–6 на релізній збірці: пристрій (назва), збірка, світиться чи ні.
- [ ] Список сповіщень Monitoring після перевірки збігається зі знімком «до»; створене сповіщення видалено.
- [ ] Якщо на релізі не світиться: баг заведено, ключ тікета в Progress. Якщо світиться: є рішення по `master` (тікет на перенесення виправлення чи «не потрібно»).
- [ ] Висновок про `master` або підтверджений на збірці `master`, або явно позначений як «лише за кодом, на стенді не перевірено».

## Що потрібно від мене

- [x] Яка збірка Monitoring іде в реліз 0.7: гілка `v0.4` чи `master`? → відповідь: реліз 0.7. У Monitoring гілки `v0.7` нема; припущення: йому відповідає `v0.4` (відгалужена 26.11 разом з релізом), версію підтвердимо на стенді (крок 1).
- [ ] Який пристрій з потоковою підсвіткою і яка збірка на стенді, і хто дивиться на підсвітку (це видно тільки очима)? Припущення: стенд і спостереження ваші, а я лише читаю властивості пристрою та сповіщення через olympus-bus.
- [ ] Чи є вже тікет у Jira (проєкт OMA) про `murals_support` / сповіщення з підсвіткою? Я не маю доступу до Jira в цій сесії, тож перевірити не можу.
- [ ] Тікет заводите ви, а я готую чернетку англійською в `docs/`? Припущення: так.
- [ ] Чи додавати в Qase кейс або крок «сповіщення Change LED Lighting вмикає підсвітку на підтримуваних пристроях»? Зараз його нема, smoke 116 цього не перевіряє. Припущення: ні, у Qase нічого не пишемо без вашого рішення.

## Нотатки

Оригінальний опис: проблему знайдено під час аналізу коду для задачі «Створити Аксептанс тести для Murals». Стосується Monitoring, а не Murals, тому в аксептанс-набір не входить.

Де в коді (за оригінальним описом): `Olympus/monitoring` (master): `Monitoring/src/bin/monitoring/LightingAlertExecutor.cpp`, рядки 61 і 117; `Monitoring/src/lib/device_properties/BusPropertyIds.h`, рядок 32. У `Olympus/device-manager`, гілка `origin/v0.7`, `murals_support` лишилася тільки в одному тесті.

Статус на момент створення: що Monitoring читає стару властивість, підтверджено пошуком у коді; сам наслідок (пристрої не світяться) — припущення, на стенді не перевірено; чи є тікет у Jira — не перевірялося.

## Progress

- План готовий: вивчив 9 файлів і 3 гілки, 8 кроків, 5 питань
- План оновлено після відповіді на питання 1 (реліз 0.7): звірив з компонентами iCUE Apps 0.7 і гілками Monitoring; лишилось 4 питання
