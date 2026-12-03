---
title: Агент на іншому комп’ютері отримує шлях до файлу на вашому
project: herdr-app
column: todo
created: 1796288692779
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ви запускаєте задачу в просторі, відкритому на іншому комп’ютері. Агент там відкривається, але одержує посилання на картку в папці вашого Windows-комп’ютера. Якщо папка між ними не спільна, він не може прочитати завдання чи записати результат.

Вибір віддаленого простору змінює місце запуску агента, але не змінює адресу файлу, який йому пропонують відкрити.

**Як перевірити виправлення**

Запустити тестову картку в просторі іншої машини. Агент має отримати доступ до правильної картки, а його запис має з’явитися в ній. Якщо передачу файлу не підтримано, це має бути зрозуміло до запуску.

[Пункт 12 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 2004 · mods/board/main.js, рядок 2515.

## Progress
