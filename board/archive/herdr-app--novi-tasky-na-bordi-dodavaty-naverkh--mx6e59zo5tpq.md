---
title: Нові таски на борді додавати наверх списку To Do
project: herdr-app
column: done
created: 1796231985108
agent: t3x
started: 1796245490415
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Нові таски на борді додавати наверх списку To Do

## Progress

- [x] 2026-12-02 (t3x, Claude Code): у колонці To do картки тепер упорядковані від найновішої до найстарішої, тож нова задача з'являється нагорі. Задачі, що чекають на людину, як і раніше, вище за всіх. Інші колонки не змінювались.
- [x] Те саме впорядкування діє для переходу між картками клавішами j/k.
- [x] Перевірено: `herdr-app check`, скріншот борди (нагорі To do — найновіша задача «окрема копія коду (worktree)…»).
- Порядок повернутої в To do задачі визначає дата її створення, а не час повернення. Ручне впорядкування — окрема задача «пріоритет у To do і «наступна задача»».

### Result

Нові задачі тепер з'являються нагорі колонки To do. Код: [mods/board/main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>) (функція `sorted`); попередня версія: `board/code-backup/main.before-todo-order.js`.
