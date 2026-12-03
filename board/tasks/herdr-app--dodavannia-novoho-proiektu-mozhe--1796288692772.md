---
title: Додавання нового проєкту може затерти збережені папки інших проєктів
project: herdr-app
column: todo
created: 1796288692772
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Дошка зберігає назви проєктів і їхні папки в одному файлі. Якщо файл після редагування має незнайому для дошки структуру, вона може показати порожній список. Додавання одного нового проєкту тоді замінить старі записи.

Самі задачі залишаються у своїх файлах. Однак дошка може забути папки, де запускати агентів для попередніх проєктів.

**Як перевірити виправлення**

На копії списку проєктів перевірити файл, який можна прочитати, але в якому список записано в іншій формі. Перед додаванням проєкту дошка має пояснити проблему та зберегти початкові записи.

[Пункт 19 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 278 · mods/board/main.js, рядок 1820.

## Progress
