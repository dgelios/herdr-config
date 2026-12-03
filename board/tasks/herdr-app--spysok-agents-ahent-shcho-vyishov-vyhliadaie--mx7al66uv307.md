---
title: Список Agents: агент, що вийшов, виглядає живим
project: herdr-app
column: todo
created: 1796286474390
priority: low
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ви закрили агента в його вкладці, але сама вкладка лишилася відкритою й показує звичайний командний рядок PowerShell. Ліворуч у списку Agents ця вкладка досі може виглядати як вільний агент. На дошці цей самий агент уже позначений як завершений.

Через різні позначення легко вирішити, що агент доступний і чекає наступного завдання.

**Як перевірити виправлення**

Завершити тестового агента, залишивши PowerShell відкритим. Список Agents і дошка мають однаково показувати, що сесія агента закінчилася. Після повторного справжнього запуску агент має знову з’явитися активним.

[Пункт 22 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/my-agents/main.js, рядок 508 · mods/board/main.js, рядок 660.

**Попередні спостереження**

Коли агент (Claude Code, Codex…) завершився, а PowerShell у його вкладці лишився відкритим, Herdr і далі показує його останній статус (напр. «idle»). Через це бічний список Agents (`mods/my-agents`) показує такий термінал як живого вільного агента, а його меню «New here» / «Open beside» поводяться з ним як з агентом.

Дошка це вже розпізнає (задача «Борда: агент вийшов, а PowerShell лишився…», mx6q09hxd99q): ознака — у терміналі на передньому плані знову той самий PowerShell, що відкрив вкладку (`terminals()[i].foreground.pid === terminals()[i].pid` і ім'я процесу — оболонка). Функція `quitAddresses()` у `mods/board/main.js`.

Що можна зробити в `mods/my-agents`: таких показувати сірими з написом «exited» (або ховати) і не рахувати їх у статусі простору. Можливо, варто також повідомити розробникам Herdr (`app.feedback`): на Windows статус агента не скидається, коли PowerShell повертається на передній план (так написано і в `hc --skill`: «Windows and Unix PowerShell do not clear on shell return yet»).

Знайдено під час задачі herdr-app--borda-ahent-vyishov-a-powershell-lyshyvsia--mx6q09hxd99q.md.

## Progress
