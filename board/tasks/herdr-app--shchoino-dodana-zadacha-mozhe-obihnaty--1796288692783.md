---
title: Щойно додана задача може обігнати ту, що вже стоїть у черзі
project: herdr-app
column: todo
created: 1796288692783
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Агент закінчив першу задачу. Друга вже чекає в черзі. Якщо в паузі перед її запуском дати йому третю задачу через «Start with…», він може отримати третю раніше за другу.

Особливо помітно, коли порядок важливий. Наприклад, агент може отримати прохання підготувати підсумок раніше, ніж перевірить дані для цього підсумку.

**Як перевірити виправлення**

Поставити другу задачу в чергу. Відразу після завершення першої вручну призначити третю. Наступною має початися друга задача, а третя має стати за нею.

[Пункт 8 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 808.

## Progress
