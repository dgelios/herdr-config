---
title: Через зміну однієї картки дошка двічі перечитує всі задачі
project: herdr-app
column: todo
created: 1796289489933
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Агент дописав один рядок у Progress. Щоб показати його, кожна відкрита копія дошки двічі переглядає всю папку задач і читає файли по одному. Витрати зростають разом із дошкою, навіть якщо змінюється та сама одна картка.

**Що показала перевірка**

У тесті на 49 картках одна зовнішня зміна після початкового завантаження спричинила 98 читань карток і ще два читання списку проєктів. Це 100 запитів на одну копію дошки. Лічильник фіксував звернення до файлового API. Частину даних система могла взяти з кешу.

**Як перевірити виправлення**

Порахувати читання після зміни одного відомого файлу на вже відкритій дошці. За звичайного сповіщення має оновитися змінена картка без повторного обходу всієї папки. Окремо перевірити створення, видалення, перейменування й відновлення після пропущених сповіщень.

[Пункт 26 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 1741.

## Progress
