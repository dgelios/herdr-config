---
title: Велика дошка може перестати показувати оновлення карток
project: herdr-app
column: todo
created: 1796289489934
priority: high
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ви відкрили всі проєкти. Що більше на дошці карток, то довше вона готує їх до показу, навіть коли більшість нижче за край екрана. Коли Herdr зупиняє це оновлення, ви можете бачити попередній стан дошки.

**Що показала перевірка**

На копії робочих карток у штатній перевірці Herdr підготовка 25 карток займала 11–12 мс, 49 карток — 19–20 мс, 100 — 38–40 мс. При 200 картках з повтореним складом задач усі п’ять спроб відобразити всі колонки було перервано. Відомий ліміт Herdr на побудову одного представлення становить 50 мс. Це перевірка побудови інтерфейсу, до малювання на екрані.

**Як перевірити виправлення**

Відкрити дошку з 200 типовими задачами, прокрутити до останньої, змінити одну картку та перемкнути фільтр. Зміни мають з’явитися, усі картки мають бути доступні через прокручування, Herdr має завершити побудову без переривань.

[Пункт 25 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 3587.

## Progress
