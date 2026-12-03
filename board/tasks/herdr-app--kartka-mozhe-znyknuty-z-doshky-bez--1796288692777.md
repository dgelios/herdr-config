---
title: Картка може зникнути з дошки без пояснення, хоча її файл існує
project: herdr-app
column: todo
created: 1796288692777
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Картка накопичила великий звіт або її файл тимчасово не вдалося прочитати. Після оновлення картка зникає з колонки, а лічильник зменшується. Виглядає так, ніби її хтось видалив.

У перевірці файл залишався на місці. Дошка просто пропустила його під час завантаження й нічого не показала про причину.

**Як перевірити виправлення**

Тимчасово зробити тестову картку недоступною для читання та окремо перевірити великий файл. На дошці має лишитися видиме пояснення, яку саме картку не вдалося прочитати. Коли доступ повернеться, вона має відкритися зі своїми даними.

[Пункт 14 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 1222.

## Progress
