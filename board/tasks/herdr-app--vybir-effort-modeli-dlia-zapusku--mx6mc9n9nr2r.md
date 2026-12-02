---
title: Вибір effort моделі для запуску.
project: herdr-app
column: doing
created: 1796245748181
priority: high
agent: t46
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. -->

В нас вже є можливість вибору Агента, моделі.
Тепер треба додати можливість вибирати effort.
Треба переосмислити кнопку Start with та зробити вибір сессій, агента, моделі та effort більш зручним.

## Progress

**Задум.** Замість ланцюжка з двох-трьох випадних списків — одне вікно "Start task", де видно все одразу:
три колонки (Хто · Модель · Effort), унизу рядок "що саме буде запущено" і кнопка Start (Enter).
Вікно пам'ятає останній вибір (агент, а для кожного агента — його модель та effort), тож звичний запуск — це
"Start with…" → Enter.

- [x] З'ясувати, як кожен агент приймає effort (перевірено наживо, без запуску задач):
  - Claude Code: `--effort low|medium|high|xhigh|max`
  - Codex: `-c model_reasoning_effort=<рівень>`; рівні у кожної моделі свої (з `~/.codex/models_cache.json`)
  - Antigravity: effort зашитий у назву моделі (`gemini-4-hydrogen-high`), без моделі — `--effort`; разом вони конфліктують
  - OpenCode: `модель#рівень` у вбудованому конфігу; рівні кожної моделі дає `opencode api GET /api/model`
- [ ] Нове вікно запуску: Хто (нова сесія / агент, що вже працює) · Модель · Effort · Start
- [ ] Пам'ятати останній вибір
- [ ] Передавати effort агентам при запуску
- [ ] Перевірка: `herdr-app check`, знімки вікна, запуск кожного агента з вибраним effort
