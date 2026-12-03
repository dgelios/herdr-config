---
title: При перетягуванні може пересунутися інша вкладка
project: herdr-app
column: todo
created: 1796288692773
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

У вас відкриті вкладки A, B, C і D. Ви затиснули C, щоб пересунути її до B. Поки тримали кнопку, програма у вкладці A завершилася й A закрилася. Після відпускання пересунутися може D.

Інтерфейс запам’ятовує порядкове місце вкладки. Після закриття A на старому місці C уже стоїть D.

**Як перевірити виправлення**

Повторити цю послідовність. Має переміститися саме C. Якщо під час перетягування закрилася сама C, жодна інша вкладка не повинна змінити місце.

[Пункт 18 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/my-tabs/main.js, рядок 116.

## Progress
