---
title: Додати фільтр який по нажаттю покаже все, що лежить на ревью
project: herdr-app
column: done
created: 1796250853196
agent: t58
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Progress

- [x] Кнопка «Review N» у заголовку дошки (поруч із Focus): показує лише колонку Review — усі задачі на ревʼю з усіх проєктів, на картках видно проєкт
- [x] Замість фільтра проєктів — смужка «Everything in Review: N tasks, all projects» з кнопкою «Whole board»; вихід: та сама кнопка, клавіша R або Esc
- [x] Клавіша R на дошці, пункт у палітрі «Task board: Review (everything waiting for review)» (команда `board.review`)
- [x] `herdr-app check` пройдено; перевірено в застосунку (увімк./вимк., знімки)
- Резервна копія коду до змін: board/code-backup/main.before-review-filter.js

- [x] Банер «This view could not be re-rendered; interrupted»: Herdr обриває render() мода після 50 мс (herdr-app `sandbox.rs`, Budgets.render). Дошка малювалась ~45–50 мс: кожна картка To do двічі рахувала «Start with…» (lastStartText розбирав 67 КБ списків моделей + пошук агентів проєкту). Тепер це рахується раз на перемальовування (`memo`), panes() — один раз в agentStates: 45 → 11 мс на 21 задачі.

### Result
На дошці є кнопка «Review» (або клавіша R): одним натиском показує все, що лежить на ревʼю, з усіх проєктів; ще раз натиснути, R чи Esc — повертає всю дошку. Код: [main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>)
