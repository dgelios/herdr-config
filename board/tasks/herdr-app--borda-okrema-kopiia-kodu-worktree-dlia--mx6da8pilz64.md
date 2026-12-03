---
title: Борда: окрема копія коду (worktree) для кодових задач
project: herdr-app
column: todo
created: 1796230537110
priority: none
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ідея №10 з топ-10. Обсяг роботи: L (S — малий, M — середній, L — великий).

- У «Start with…» галочка «у власній копії (worktree)»: через вбудований мод Herdr `worktree` (`{branch, tab, argv}`).
- У Review — кнопка «Show changes» відкриває панель Changes для цієї копії; у Done — «Злити і прибрати копію».

Чому: найпоширеніший прийом агентних бордів (Vibe Kanban, Conductor, Paradev, Orchestrator, Claude Code) — кілька агентів в одному репо без конфліктів. Не вище в списку, бо більшість наших задач — не код (Jira, таблиці, аналіз), а злиття змін — складний крок для не-програміста.

Джерело: задача «Аналіз ідей для нашої борди» (herdr-app--analiz-idei-dlia-nashoi-bordy--mx6bvgsd0dd0.md), розділ Progress → «Топ-10 ідей».

## Progress
