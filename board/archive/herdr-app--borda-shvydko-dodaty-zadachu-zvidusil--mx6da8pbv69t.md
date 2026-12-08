---
title: Борда: швидко додати задачу звідусіль
project: herdr-app
column: done
created: 1796230537103
agent: t56
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ідея №3 з топ-10. Обсяг роботи: S (S — малий, M — середній, L — великий).

- Пункт палітри / клавіша «New task» відкриває маленьке вікно: назва і проєкт (за замовчуванням — поточний простір). Борду відкривати не треба.
- Агенти теж додають задачі: пояснити формат файлу в CLAUDE.md і Codex AGENTS.md — агент, що помітив окрему проблему, кладе її в To do, а не губить.

Чому: Todoist Quick Add, Trello Inbox, Linear Triage. Backlog.md і Task Master дають агентам CLI/MCP для створення задач.

Джерело: задача «Аналіз ідей для нашої борди» (herdr-app--analiz-idei-dlia-nashoi-bordy--mx6bvgsd0dd0.md), розділ Progress → «Топ-10 ідей».

## Progress

- [x] Вікно «New task» (назва + проєкт, за замовчуванням — проєкт поточного простору), без відкриття борди
- [x] Пункт палітри «Task board: new task» і клавіша
- [x] Формат файлу задачі для агентів: `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`, примітка в кожному файлі задачі
- [x] Перевірка (`herdr-app check`, скриншот, тестова задача) і нотатки в AGENTS.local.md

**Що зроблено**
- **Ctrl+Shift+A** або палітра (Ctrl+Shift+P → «Task board: new task») відкриває маленьке вікно «New task»: назва, проєкт (за замовчуванням — проєкт поточного простору; нижче кнопки з відомими проєктами і «No project»). Enter додає задачу в To do, Esc закриває. Борду відкривати не треба; якщо вона десь відкрита, задача з'являється в ній одразу, зверху To do.
- Агенти: у `~/.claude/CLAUDE.md` і `~/.codex/AGENTS.md` додано пункт «Adding a task» — формат файлу і правило: помітив окрему проблему — не виправляй мимохідь і не губи, а поклади в To do (без `agent:`, перевір, чи немає такої вже, згадай у звіті).
- Те саме одним реченням — у примітці всередині кожного файлу задачі, щоб бачили й агенти без цих файлів (OpenCode, Antigravity). Через це борда один раз переписала всі 19 файлів задач (змінився лише цей рядок примітки).
- Перевірено: знімок вікна; збереження (тимчасовий автотест, прибрано); агент на Haiku з вигаданою проблемою сам правильно створив задачу в To do за інструкцією з CLAUDE.md (тестові задачі видалено). Руками не перевірено: введення тексту, Tab і кліки у вікні — спробуй Ctrl+Shift+A.

### Result
Ctrl+Shift+A / палітра «Task board: new task» — вікно «New task» (назва + проєкт поточного простору) без відкриття борди; агенти знають формат і кладуть окремі проблеми в To do.
Код: [mods/board/main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>), інструкції: [CLAUDE.md](<C:/Users/Gelios/.claude/CLAUDE.md>)
