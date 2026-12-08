---
title: При одночасному відкритті вкладок задача може піти чужому агенту
project: herdr-app
column: todo
created: 1796288692790
priority: high
refine: ready
planner: t6v
started: 1796727771579
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

Коли з дошки запускають перевірку звіту чи іншу задачу, картка й уся її серія мають потрапити до агента, запущеного саме для цієї задачі. Кнопка «Go to agent» має вести до нього, навіть якщо одночасно відкрилася вкладка іншого агента. Якщо дошка не може підтвердити, який термінал відкрився для задачі, решта карток серії залишаються на своїх місцях.

## Кроки

1. Відтворити помилку на тестових картках: одночасно запустити з дошки серію та відкрити вкладку іншого агента. У поточному коді дошка бере перший новий термінал серед усіх просторів.
2. У `mods/board/main.js` прив’язати кожен запуск до конкретної створеної вкладки й термінала. Врахувати відкриття вкладки як у наявному просторі, так і під час створення простору для проєкту. Прив’язка має працювати навіть для двох запусків з однаковою назвою в одному просторі.
3. Використовувати підтверджений термінал для запису виконавця, додавання решти серії до його черги та надсилання першого повідомлення агентам, які отримують його вже після відкриття вкладки. Перевірити той самий механізм для «Continue with…» і «Refine…», бо вони також ним користуються.
4. Якщо термінал цього запуску не вдалося підтвердити, показати повідомлення на дошці, залишити решту серії на місці й не надсилати повідомлення іншому терміналу. Додавати решту серії в чергу лише після того, як першу картку успішно прив’язано до підтвердженого виконавця.
5. Запустити `herdr-app check mods/board` і пройти наведені нижче перевірки в Herdr на тестових картках.

## Як перевірити, що готово

- [ ] На дошці вибрати три тестові картки одного проєкту й натиснути «Run one by one with…», обравши нову сесію. Під час запуску відкрити вкладку іншого агента в іншому просторі. «Go to agent» на першій картці веде до обраного агента, дві наступні стоять у його черзі в порядку вибору, а сторонній агент не отримує карток чи повідомлень.
- [ ] У тому самому просторі майже одночасно запустити дві тестові картки з однаковою назвою. Кнопка «Go to agent» на кожній веде до окремої вкладки, створеної саме для неї.
- [ ] Запустити одну тестову картку без одночасного відкриття інших вкладок. Повторити для проєкту без відкритого простору. У кожному випадку обрана сесія отримує задачу, а «Go to agent» відкриває її вкладку.
- [ ] Повторити запуск серії в умовах, коли її термінал не вдалося підтвердити, але видно іншу нову вкладку. На дошці з’являється повідомлення, решта серії залишається в «To do» без нового призначення, а картка й повідомлення не потрапляють до стороннього агента.

## Що потрібно від мене

- Нічого

## Нотатки

[Пункт 1 у звіті рев’ю](../review-2026-12-03.md) · [Пошук термінала після запуску](../../mods/board/main.js#L2928)

## Progress

- План готовий: 5 кроків, 4 перевірки, питань немає
