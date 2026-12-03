---
title: Борда: агент вийшов, а PowerShell лишився — дошка вважає агента вільним
project: herdr-app
column: done
created: 1796251906581
priority: high
agent: t59
started: 1796286055246
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

**Що не так.** Агентів з дошки запускаємо як `pwsh -NoExit -Command "& 'claude' …"`. Коли агент завершується (/exit, збій, ліміт), PowerShell лишається відкритим, а Herdr **лишає останній статус агента** (наприклад `idle`). Для дошки це виглядає як живий і вільний агент.

Перевірено тестом (2026-12-02): фейковий агент у `pwsh -NoExit` повідомив `working`, потім `idle` і вийшов — термінал повернувся до `PS C:\…>`, а `hc get` і далі показує `status: idle`. Після цього `hc send <t> "Herdr task: … - read this file…"` повернув успіх (код 0), а PowerShell відповів помилкою «Herdr is not recognized».

**Наслідки на дошці:**
- Черга (`queued:`) для такого агента: дошка «відправляє» наступну задачу в PowerShell, переносить її в In progress з `agent:` — і ніхто над нею не працює.
- «Start with…» показує його серед «Running agents» як вільного (send now).
- Картка In progress показує «stopped · check it» замість «agent exited»; якщо агент упав посеред роботи зі статусом `working` — картка вічно «working · 3h».

**Що зробити:** вважати агента живим, лише коли в терміналі зараз працює сам агент, а не оболонка: перевіряти процес на передньому плані (`hc get <t>` → `foreground.name`: `pwsh.exe`/`powershell.exe`/`cmd.exe` = агента вже нема) або `program` з `terminals()`, якщо він відстежує поточний процес. Такий термінал показувати як «agent exited», не слати йому черги і не пропонувати в «Start with…». Перевірити на фейковому агенті (pwsh, що друкує OSC 7501 і виходить).

Знайдено в задачі «Проаналізувати що буде, якщо тікет є, а сессія в якій він робився видалена» (herdr-app--proanalizuvaty-shcho-bude-iakshcho--mx6pekds8uj3.md), розділ Progress.

## Progress

Зроблено в `mods/board/main.js` (копія до змін: `board/code-backup/main.before-exited.js`).

- [x] Знайти надійну ознаку, що агент вийшов: на передньому плані в терміналі знову той самий PowerShell, що відкрив вкладку (у даних Herdr: `foreground.pid` = `pid` термінала, і це оболонка). Поки агент працює, навіть коли він запускає команди, на передньому плані лишається сам агент (перевірено для Claude Code, OpenCode, Antigravity)
- [x] Дошка більше не вважає такого агента живим: черга йому нічого не шле, «Start with…» не показує його серед запущених агентів, «New task for it» не відкривається (тост «агент вийшов, його PowerShell ще відкритий»)
- [x] Картка In progress показує «agent exited», а не «stopped · check it», і сама не переїжджає в Review
- [x] Задача в черзі до такого агента показує «agent quit: take it out, start it again»
- [x] Перевірено наживо з фейковим агентом: задача в черзі 25 с лишалась у черзі; коли агента знову запустили в тому ж терміналі, черга одразу віддала йому задачу; Herdr помічає вихід агента менш ніж за секунду
- [x] Тестові картки, фейковий агент і тимчасовий мод прибрано; нотатка в `AGENTS.local.md`

Окремо помітив: бічний список Agents (`mods/my-agents`) теж показує такого агента живим. Додав картку в To do: «Список Agents: агент, що вийшов, виглядає живим» (herdr-app--spysok-agents-ahent-shcho-vyishov-vyhliadaie--mx7al66uv307.md).

### Result
Дошка розпізнає агента, що вийшов з PowerShell: не шле йому задачі з черги, не пропонує в «Start with…», а на картці пише «agent exited». Перевірено наживо з фейковим агентом.
Код: [main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>), нотатки: [AGENTS.local.md](<C:/Users/Gelios/.config/herdr-app/AGENTS.local.md>)
