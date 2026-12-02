---
title: Борда: пріоритет у To do
project: herdr-app
column: todo
created: 1796230537105
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. -->

Ідея №5 з топ-10. Обсяг роботи: S (S — малий, M — середній, L — великий).

- Поле `priority:` (high / normal / low) і кнопки «вгору/вниз» (або Shift+J/K); порядок зберігається у файлі.
- Коли жоден агент не чекає, банер NEXT MOVE пропонує першу задачу з To do з кнопкою «Start with…».
- М'яке обмеження: «Start with…» попереджає, якщо вже працюють, наприклад, 3 агенти або в Review лежить 3+ задачі.

Чому: пріоритет у Triage (Linear), список next за «терміновістю» (Taskwarrior), Today (Things), ліміти колонок (Jira, GitHub Projects). Мод Coordinator обмежує трьома агентами одночасно. Зараз To do впорядковано лише за датою створення.

Джерело: задача «Аналіз ідей для нашої борди» (herdr-app--analiz-idei-dlia-nashoi-bordy--mx6bvgsd0dd0.md), розділ Progress → «Топ-10 ідей».

## Progress
