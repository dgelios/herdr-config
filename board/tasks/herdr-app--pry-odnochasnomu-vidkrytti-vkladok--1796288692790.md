---
title: При одночасному відкритті вкладок задача може піти чужому агенту
project: herdr-app
column: todo
created: 1796288692790
priority: high
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ви запускаєте з дошки перевірку звіту. У той самий момент в іншому просторі відкривається вкладка іншого агента. У картці з’являється цей інший агент. Кнопка «Go to agent» веде до нього, а за ним можуть закріпитися й наступні задачі із серії.

Дошка вважає першою новою вкладкою саме ту, яку вона щойно попросила відкрити. Якщо одночасно відкрилися дві, перша у списку може належати іншій людині чи задачі.

**Як перевірити виправлення**

Під час запуску відкрити ще одну вкладку в іншому просторі. Перша картка і вся її черга мають потрапити лише до обраного агента. Якщо його не вдалося визначити, черга має залишитися на місці.

[Пункт 1 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 2528.

## Progress
