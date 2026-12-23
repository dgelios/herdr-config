---
title: Start with… може відкрити агента не в тій папці
project: herdr-app
column: todo
created: 1798029691832
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

У `mods/board/main.js` (близько рядка 2395) дошка бере для нового агента `space.folder`, тобто папку, де простір створили. Назва простору натомість відповідає живій папці його першого термінала, тому шляхи можуть різнитися (приклад: `opencode`: `F:\CCProjects` замість `C:\Users\Gelios\.config\opencode`).

Знайдено в коді під час виправлення кнопки `>_` у списку зліва; на дошці не відтворювалося. Там це вирішує `spaceFolder()` у `mods/my-agents/main.js`. Перевірити також, чи не краще брати папку, збережену для проєкту.

## Progress
