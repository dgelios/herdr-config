---
title: Борда: пріоритет у To do
project: herdr-app
column: done
created: 1796230537105
agent: t41
started: 1796247545817
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

- Поле `priority:` (high / normal / low) 
Гарно виділяти приорітет кольорами.

## Progress

- [x] Поле `priority:` у файлі задачі: `high` / `low` (звичайний пріоритет не записується; `urgent`, `p1`, `Low`, «високий» теж читаються)
- [x] Кольори на картках: High — червона мітка «High» і червона смужка зліва; Low — синя мітка «Low» і приглушений заголовок у To do; Normal — непомітний значок «=»
- [x] Зміна пріоритету: клік по мітці/значку на картці (normal → high → low → normal), клавіша P на вибраній картці, або три кнопки «Priority» у відкритій задачі
- [x] To do впорядковано: спершу High, потім Normal, потім Low (усередині — новіші зверху; задачі в черзі, як і раніше, найвище)
- [x] Перевірка: `herdr-app check` пройдено; наживо на тестових задачах (без агентів) — кольори, сортування, запис у файл, відкрита задача; тестові задачі прибрано
- [x] Нотатки в `AGENTS.local.md`; запасна копія коду до змін: `board/code-backup/main.before-priority.js`

Не перевірено кліком миші: сам клік по мітці й клавішу P (запис пріоритету перевірено тим самим кодом через тимчасовий тестовий виклик).

### Result

На борді з'явився пріоритет: поле `priority:` (high / normal / low), червона мітка і смужка для High, синя мітка для Low; To do показує High зверху, Low знизу. Міняється кліком по мітці на картці, клавішею P або кнопками «Priority» у відкритій задачі.
Код: [main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>)

#### Правки після перегляду (2026-12-02)

- [x] Normal тепер жовтуватий, Low — голубий, High лишився червоним
- [x] Пріоритет можна прибрати зовсім: задача без рядка `priority:` — «без пріоритету» (так створюються нові задачі), на картці тоді сірий прапорець
- [x] Як прибрати: правий клік по мітці на картці, або клікати по ній до кінця кола (без → High → Normal → Low → без), або кнопка «None» у відкритій задачі
- [x] Порядок у To do: High, Normal, без пріоритету, Low
- [x] Перевірка: `herdr-app check` пройдено; кольори й кнопки переглянуто на знімках з тестовими задачами (прибрано)

### Result

Пріоритет на борді: High — червоний, Normal — жовтуватий, Low — голубий, а також «без пріоритету» (сірий прапорець; так створюються нові задачі). Прибрати: правий клік по мітці або «None» у відкритій задачі. To do: High, Normal, без пріоритету, Low.
Код: [main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>)

#### Medium за замовчуванням (2026-12-02)

- [x] Середній пріоритет тепер називається Medium і є пріоритетом за замовчуванням: задача без рядка `priority:` — Medium (жовта мітка); це стосується і нових, і всіх наявних задач
- [x] «Без пріоритету» лишилось окремим станом: у файлі `priority: none`, на картці сірий прапорець
- [x] Клік по мітці: Medium → High → Low → без → Medium; правий клік — прибрати пріоритет
- [x] `priority: normal` у файлі читається як Medium
- [x] Перевірка: `herdr-app check` пройдено; на знімках із тестовими задачами (прибрано): задача без рядка і з `normal` показує Medium, `none` — прапорець

### Result

Пріоритет на борді: High — червоний, Medium — жовтуватий (за замовчуванням для всіх задач без рядка `priority:`), Low — голубий, і «без пріоритету» (сірий прапорець). Прибрати: правий клік по мітці або «None» у відкритій задачі. To do: High, Medium, без пріоритету, Low.
Код: [main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>)

#### Вибір пріоритету — випадний список (2026-12-02)

- [x] На картці: клік по мітці пріоритету (біля неї тепер стрілочка ▾) відкриває список High / Medium / Low / No priority, поточний позначено галочкою
- [x] У відкритій задачі: той самий список, кнопка «Priority» замість ряду кнопок
- [x] Прибрано клік «по колу» і правий клік; клавіша P на вибраній картці лишилась (перемикає по колу)
- [x] Перевірка: `herdr-app check` пройдено; на знімках переглянуто список, картки й відкриту задачу; запис вибору у файл перевірено кодом списку на тестовій задачі (прибрано)

Не перевірено кліком миші: що список відкривається саме біля мітки (він відкривається так само, як меню «Start with…»).

### Result

Пріоритет на борді: High — червоний, Medium — жовтуватий (за замовчуванням), Low — голубий, і «без пріоритету». Вибирається з випадного списку: клік по мітці на картці або кнопка Priority у відкритій задачі. To do: High, Medium, без пріоритету, Low.
Код: [main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>)
