---
title: У розділеній вкладці дія сусіднього агента може передчасно здати задачу
project: herdr-app
column: todo
created: 1796289489930
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

В одній вкладці поруч працюють два агенти. Першому щойно віддали задачу, він ще не почав. Другий у цей момент попросив уточнення. Дошка може вирішити, ніби перший уже закінчив, і перенести його картку в Review.

**Що показала перевірка**

Дошка використовує час останньої зміни в усій вкладці. У тесті з двома панелями змінився стан лише сусіда. Цього вистачило, щоб нова задача першого агента без черги перейшла на перевірку.

**Як перевірити виправлення**

Розмістити двох агентів в одній вкладці. Після передачі картки першому змінити статус лише другого. Картка першого має залишитися в роботі до сигналу від самого виконавця або явної дії в картці.

[Пункт 29 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 1346.

## Progress
