---
title: Вибір effort моделі для запуску.
project: herdr-app
column: done
created: 1796245748181
priority: high
agent: t46
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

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
- [x] Нове вікно запуску: Хто (нова сесія / агент, що вже працює) · Модель · Effort · Start
- [x] Пам'ятати останній вибір
- [x] Передавати effort агентам при запуску
- [x] Перевірка: `herdr-app check`, знімки вікна, запуск кожного агента з вибраним effort
- [ ] Перевірити руками кліки та Enter у вікні (агент не може клацати у вікні Herdr — це лишилось людині)

**Що змінилось для людини**

- "Start with…" (у відкритій задачі, ▷ на картці To do, "Run one by one with…") тепер відкриває одне вікно по центру
  замість двох списків один за одним.
- Ліва колонка "Who does it": зверху нова сесія (встановлені агенти; біля кожного — з чим його запускали минулого
  разу), нижче агенти, що вже працюють (та сама сесія: "send now" або "queue").
- Середня колонка "Model": Default (поруч сірим — що зараз стоїть у налаштуваннях самого агента, напр. `opus`) і
  список моделей. Пошук з'являється лише для довгих списків (OpenCode, 393 моделі).
- Права колонка "Effort": Default (поруч — що зараз у налаштуваннях, напр. `XHigh`) і рівні, які вміє **саме ця**
  модель (у Codex буває `Ultra`, в OpenCode — `Minimal`, у кожної моделі свій набір).
- Унизу словами написано, що саме запуститься ("New tab in herdr-app · Codex · GPT-6-Luna · High effort"), кнопки
  Cancel і Start. Enter = Start, Esc = закрити. Клік повз вікно його не закриває (щоб не обірвати запуск на півдорозі).
- Вікно відкривається на останньому виборі, тож звичний запуск — "Start with…" → Enter.
- Для агента, що вже працює, модель та effort не міняються (сесія лишається зі своїми) — про це там написано.

**Перевірено**

- Кожен спосіб передати effort запущено наживо, екран агента показав рівень: Claude — "Haiku 5.5 with low effort",
  Codex — "GPT-6-Luna low", Antigravity — "Gemini 4 Hydrogen · low / xhigh", OpenCode — "Seaglass Alpha Free · high".
  Задач цим агентам не давав, тестові термінали закрив.
- Списки моделей і рівнів прочитано зі справжніх агентів цього комп'ютера (Claude 4, Codex 8, Antigravity 1, OpenCode 393).
- Вікно відкрито в Herdr у п'яти станах (Claude, Codex, OpenCode, Antigravity, запуск кількох задач агентом, що вже
  працює) і переглянуто на знімках. Тимчасовий мод для цього видалено, запам'ятований вибір повернуто як був.
- **Не перевірено:** кліки по рядках і Enter (агент не може натискати у вікні). Якщо щось не клацається — напишіть.

Копія коду до змін: `board/code-backup/main.before-effort.js`.

### Result

"Start with…" тепер відкриває одне вікно: хто робить (нова сесія чи агент, що вже працює) · модель · effort · Start (Enter); останній вибір запам'ятовується. Effort передається Claude Code, Codex, Antigravity та OpenCode — кожен перевірено наживо. Кліки та Enter у вікні лишилось спробувати руками.
Знімок вікна: [start-window-effort.png](<C:/Users/Gelios/.config/herdr-app/board/shots/start-window-effort.png>)
