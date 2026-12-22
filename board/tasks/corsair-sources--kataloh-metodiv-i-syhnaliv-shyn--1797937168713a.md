---
title: Bus 1/5: каталог методів і сигналів усіх шин
project: Corsair_sources
column: todo
created: 1797937168713
parent: 1797936772903
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

Одна команда обходить усі запущені шини Olympus і записує каталог: які об'єкти є, які в них методи, параметри з типами й сигнали. Каталог потрібен і для порівняння білдів, і для фазера. Команда тільки читає.

## Що я з'ясував

- Шин п'ять: Hub, Murals, Monitoring, Widgets, Cooling. Адресу кожної пише сама програма у файл `*.state` в `%LOCALAPPDATA%\Corsair\iCUE\Bus`. Порти міняються, старі файли лишаються, тож треба перевіряти, що процес із файлу живий.
- Кожен об'єкт відповідає на запит `cue.BusObject.describe`. Назви методів там правильні, а типи параметрів хибні (усюди `bool`), є зайві параметри й немає жодного сигналу. Це відомі баги OL-9466 і OCA-163.
- Точні типи й сигнали є у файлах контрактів `.cidl` у репозиторіях `F:\Corsair_sources\Olympus\*`, на релізних гілках.
- Частини об'єктів немає в загальному списку: пристрій, група охолодження, пресет. Їхні адреси повертають інші методи, наприклад `get_devices`.
- Контракту `cue/ImageCatalog` (шина Widgets) у локальних `.cidl` я не знайшов. Для нього будуть лише назви методів.
- Готовий розбір `.cidl` є тільки на TypeScript ([corsair-cidl-ts-codegen](<F:/Corsair_sources/Olympus/gaminghub-ui-shared/corsair-cidl-ts-codegen/README.md>)) і на C++ ([idlc](<F:/Corsair_sources/Olympus/bus/OlympusBus/src/bin/idlc/Generator.cpp>), треба збирати). Припущення: пишемо невеликий розбір на Python, а README першого беремо як опис синтаксису.

## Кроки

1. Створити папку інструмента `F:\Corsair_sources\tools\bus_contract\` (місце: питання 2 в головній задачі): README, список залежностей, папка `tests`.
2. Написати клієнт шини: підключення, виклик зі своїм тайм-аутом, розрізнення «помилка», «тайм-аут» і «з'єднання розірвано».
3. Знайти всі запущені шини за файлами `.state` і живими процесами.
4. Прочитати `.cidl` з потрібної гілки через `git show`, не перемикаючи робочі копії.
5. Обійти об'єкти через `describe`. Об'єкти, яких немає в списку, брати через методи читання.
6. З'єднати живі дані з `.cidl` у файл `catalog.json` і таблицю `catalog.md`. Окремо показати розбіжності: метод є на шині, але немає в контракті, і навпаки.

## Як перевірити, що готово

- [ ] Запустити команду каталогу, коли відкриті Hub і всі застосунки: у `catalog.md` є всі п'ять шин. 22.12.2026 на них було 56 об'єктів разом із `cue/Bus` на кожній (Hub 17, Widgets 16, Murals 11, Cooling 8, Monitoring 4).
- [ ] У `hub/TrayIcon` метод `show_system_notification` має справжні типи параметрів, а не `bool`.
- [ ] У `hub/AppSettingsService` є сигнал `theme_changed`.
- [ ] Є розділ «Розбіжності», і в ньому згадано `cue/ImageCatalog`.
- [ ] Закрити Murals і повторити: команда не падає, а пише, що шини Murals немає.
- [ ] Офлайн-тести проходять без запущеного Hub.

## Що потрібно від мене

- Нічого (місце для інструмента: питання 2 в головній задачі)

## Progress
