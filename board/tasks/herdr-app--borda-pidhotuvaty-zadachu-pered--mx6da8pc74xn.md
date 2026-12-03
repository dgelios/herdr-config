---
title: Борда: підготувати задачу перед запуском (план, підзадачі)
project: herdr-app
column: todo
created: 1796230537104
priority: high
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ідея №4 з топ-10. Обсяг роботи: M (S — малий, M — середній, L — великий).

- Кнопка «Refine» запускає агента в режимі плану: він переписує опис у «Мета / Кроки / Як перевірити, що готово / Що потрібно від мене» і ставить уточнювальні питання.
- Велику задачу розбиває на підзадачі: нові файли з `parent:`; на картці — «3 з 5 підзадач».
- Людина погоджує план, потім Start.

Чому: Task Master (parse-prd, expand_task), режим плану в Copilot, acceptance criteria в Backlog.md. «Розмиті задачі дають розмиті результати» — третя за частотою скарга. Для не-програміста — найбільший виграш у якості.

Джерело: задача «Аналіз ідей для нашої борди» (herdr-app--analiz-idei-dlia-nashoi-bordy--mx6bvgsd0dd0.md), розділ Progress → «Топ-10 ідей».

## Progress
