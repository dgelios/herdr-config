---
title: Власні дії дошки після кожного запису перечитують усю папку задач
project: herdr-app
column: todo
created: 1796300409583
priority: low
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Зовнішні зміни дошка тепер читає точково (задача «Через зміну однієї картки дошка двічі перечитує всі задачі»). Свої записи вона й далі завершує повним `reload()`: `act()`, `dispatchQueue()` і `autoLink()` у mods/board/main.js.

Найдорожчий випадок — `autoMove()`. Він працює в кожній відкритій копії дошки. Коли агент завершує хід, кожна копія сама викликає `act()` → `update()` і після цього повністю перечитує папку. Під час заміру 3 грудня було відкрито 6 копій і 56 карток, тож одне завершення агента могло дати близько 6 × 57 читань.

Що можна зробити: після `act()` перечитувати лише файли, які дія змінила (наприклад, повертати їхні шляхи з `work()` або покладатися на пакет `watchFolder`). `autoMove` варто запускати лише в одній копії.

Знайдено під час роботи над [задачею про подвійне перечитування](herdr-app--cherez-zminu-odniiei-kartky-doshka--1796289489933.md).

## Progress
