---
title: Bus 4/5: фазер з некоректними й граничними аргументами
project: Corsair_sources
column: todo
created: 1797937168716
parent: 1797936772903
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

Інструмент бере каталог, сам придумує погані та граничні аргументи для кожного дозволеного методу, викликає його і записує, що сталося. Кожну знахідку можна повторити однією командою.

## Що я з'ясував

- Хибний тип аргументу найчастіше відсікає спільний згенерований код, ще до логіки сервісу ([CppGenerators2.cpp](<F:/Corsair_sources/Olympus/bus/OlympusBus/src/bin/idlc/CppGenerators2.cpp>)). Тому найцікавіші аргументи правильного типу з дивним значенням: порожній чи дуже довгий рядок, від'ємне або величезне число, неіснуючий ідентифікатор, чужий ідентифікатор.
- В автотестах уже близько 1300 негативних тестів (рахував за назвами). Готові набори поганих значень є в [RandomGeneration.py](<F:/Corsair_sources/olympus_qa/olympus-auto-testing/lib/RandomGeneration.py>). Фазер корисний там, де тесту ще немає: нові методи й незвичні поєднання.
- На шині є небезпечні методи. Вони закривають програму (`quit`, `restart`), ставлять і видаляють застосунки, виходять з акаунта, видаляють профілі й сторінки, надсилають події збору даних (`fire_…` у `hub/DataCollectionServer`).
- Hub слухає лише локальну адресу, тому фазер треба запускати на самій тестовій машині.

## Кроки

1. Поділити методи на три групи у файлі, який можна правити руками: «читання», «зміна з поверненням», «заборонено». Новий метод без групи вважати забороненим.
2. Поставити захист: фазер працює лише на машині, ім'я якої записане у файлі дозволених. На інших він тільки показує план викликів.
3. Генерувати аргументи за типами з каталогу: відсутній параметр, зайвий, хибний тип, граничні значення, неіснуючий ідентифікатор.
4. Записувати виклик у журнал до відправлення, щоб після падіння було видно останній. Початкове число випадковості зберігати, щоб прогін можна було повторити.
5. Для групи «зміна з поверненням» читати стан до виклику, повертати після і перевіряти, що він повернувся.
6. Підключити наглядача (підзадача 3). Після падіння дочекатися відновлення сервісу й повторити останні виклики по одному, щоб знайти винний.
7. Написати звіт: метод, аргументи, що сталося, команда для повтору. Окремо позначати дивні відповіді: успіх на явно хибні дані або невідомий код помилки.

## Як перевірити, що готово

- [ ] Запустити на робочій машині: фазер відмовляється викликати методи й показує лише план.
- [ ] У плані немає `quit`, `restart`, `install`, `uninstall`, `logout`, `fire_…`.
- [ ] Офлайн-прогін на несправжній шині, де один метод навмисно «падає», а другий «зависає»: обидва є у звіті, і команда повтору відтворює кожен.
- [ ] Два прогони з однаковим початковим числом дають однаковий список викликів.

## Що потрібно від мене

- Нічого

## Progress
