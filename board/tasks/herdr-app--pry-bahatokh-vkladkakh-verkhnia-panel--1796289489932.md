---
title: При багатьох вкладках верхня панель зайвий раз опитує всі термінали
project: herdr-app
column: todo
created: 1796289489932
priority: low
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Щоб намалювати назви та значки вкладок, верхня панель щоразу заново запитує весь список панелей для кожної вкладки. Якщо у просторі відкрито багато терміналів, просте оновлення верхнього рядка потребує дедалі більше роботи.

**Що показала перевірка**

Для 30 звичайних вкладок з одним терміналом у кожній код запросив повний список 60 разів за одне оновлення. Для 50 — 100 разів. Це вимір зайвих викликів у моделі вкладок. Помітну затримку саме від них у робочому вікні не вимірювали.

**Як перевірити виправлення**

У просторі з 30 вкладками верхній панелі має вистачати одного читання списку панелей за оновлення. Назви й значки мають лишатися правильними, зокрема коли в одній вкладці одночасно є агент і звичайний термінал.

[Пункт 27 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/my-tabs/main.js, рядок 108.

## Progress
