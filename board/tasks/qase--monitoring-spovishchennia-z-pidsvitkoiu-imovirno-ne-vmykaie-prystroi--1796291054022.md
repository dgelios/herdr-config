---
title: Monitoring: сповіщення з підсвіткою, імовірно, не вмикає жодного пристрою
project: QASE
column: todo
created: 1796291054022
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Знайдено під час аналізу коду для задачі «Створити Аксептанс тести для Murals». Стосується Monitoring, а не Murals, тому в аксептанс-набір не входить.

**Що не так**

У Monitoring сповіщення може підсвітити пристрої. Щоб вибрати, які пристрої підсвічувати, Monitoring питає в кожного властивість `cue.murals_support`. Цю властивість прибрали з device-manager: замість неї тепер `cue.frame_streaming_supported`. Імовірний наслідок — сповіщення спрацьовує, але жоден пристрій не світиться.

**Де в коді**

- `Olympus/monitoring` (master): `Monitoring/src/bin/monitoring/LightingAlertExecutor.cpp`, рядки 61 і 117; `Monitoring/src/lib/device_properties/BusPropertyIds.h`, рядок 32.
- `Olympus/device-manager`, гілка `origin/v0.7`: `murals_support` лишилася тільки в одному тесті.

**Статус**

Те, що Monitoring читає стару властивість, підтверджено пошуком у коді. Сам наслідок (пристрої не світяться) — припущення: на стенді не перевірено, релізну гілку Monitoring окремо не дивилися. Чи є тікет у Jira — не перевірялося.

**Що зробити**

- На стенді з релізними збірками створити в Monitoring сповіщення з підсвіткою і подивитися, чи світяться пристрої.
- Якщо не світяться — завести баг для розробників Monitoring.

## Progress
