---
title: Картка в черзі показує агента, який ще не отримав завдання
project: herdr-app
column: todo
created: 1796288692782
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Дошка спробувала передати задачу з черги й отримала помилку. Картка повернулася в «To do», але в ній уже записаний виконавець. Вона може показувати його роботу та пропонувати «Continue with…», хоча він цієї задачі не отримав.

Тут повернення до черги відбулося. Помилка в тому, що разом із задачею залишаються дані невдалої спроби призначення.

**Як перевірити виправлення**

На тестовій черзі зімітувати помилку надсилання. Картка має зберегти місце в черзі та історію попереднього виконавця, якщо вона була. Поточний виконавець має змінитися лише після успішної передачі.

[Пункт 9 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 1465 · mods/board/main.js, рядок 1478.

## Progress
