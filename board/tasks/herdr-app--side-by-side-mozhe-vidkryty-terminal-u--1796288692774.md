---
title: «Side by side» може відкрити термінал у чужій вкладці
project: herdr-app
column: todo
created: 1796288692774
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

У меню потрібного простору ви обираєте «Side by side», щоб відкрити термінал поруч із певною панеллю. Якщо панель до того часу зникла або не встигла стати активною, новий термінал відкривається біля тієї панелі, яку ви зараз бачите.

Подібне може трапитися при перенесенні вже відкритого термінала. Він може опинитися в іншій вкладці, тож здається, що потрібна сесія зникла.

**Як перевірити виправлення**

Під час відкриття й перенесення по черзі зробити цільову панель недоступною. Дія має або завершитися біля обраної панелі, або повідомити про збій. Уже відкритий термінал має залишитися доступним на відомому місці.

[Пункт 17 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/my-agents/main.js, рядок 255 · mods/my-menu/arrange.js, рядок 88 · mods/my-agents/arrange.js, рядок 89.

## Progress
