---
title: Після заміни виконавця стара подія може передчасно здати картку в Review
project: herdr-app
column: todo
created: 1796289489931
priority: high
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Дошка помітила, що попередній агент завершив роботу. До того як вона встигла перемістити картку, ви вже передали її іншому агенту. У результаті новий агент ще працює, а картка вже в Review.

**Що показала перевірка**

Між рішенням дошки та записом у файл у тесті змінили виконавця, залишивши картку в «In progress». Старе рішення все одно переставило картку нового виконавця. Дошка перед записом звіряє лише колонку.

**Як перевірити виправлення**

Повторити заміну агента в момент оновлення. Подія завершення попереднього агента має бути проігнорована. Лише завершення актуального призначення або явна дія людини має перевести задачу в Review.

[Пункт 28 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 1365.

## Progress
