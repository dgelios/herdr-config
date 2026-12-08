---
title: Борда: зручно читати результат агента в Review
project: herdr-app
column: done
created: 1796230537101
agent: t3x
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ідея №1 з топ-10. Обсяг роботи: M (S — малий, M — середній, L — великий).

- Progress у відкритій задачі показувати відформатованим Markdown (заголовки, чекбокси, клікабельні посилання); редагувати — лише після кнопки «Edit».
- Попросити агентів (у нотатці на початку файлу задачі, CLAUDE.md, Codex AGENTS.md) закінчувати коротким блоком `### Result`: 1–3 рядки, що зроблено, і посилання на результат. Картка в Review показує саме цей блок.
- Лічильник чекбоксів Progress на картці: «5/7».

Чому: перегляд результатів — вузьке місце (peterfulop.tech, dev.to/kikakkz). `claude agents` показує однорядковий підсумок на агента, Cline Kanban — останнє повідомлення агента на картці. Наші агенти вже пишуть чекбокси, але борда показує сирий текст у полі редагування, і його легко випадково змінити.

Джерело: задача «Аналіз ідей для нашої борди» (herdr-app--analiz-idei-dlia-nashoi-bordy--mx6bvgsd0dd0.md), розділ Progress → «Топ-10 ідей».

## Progress

- 2026-12-02 (t3x, Claude Code): почав. План: 1) Progress у відкритій задачі — відформатований Markdown, кнопка Edit для редагування; 2) блок `### Result` — інструкція агентам (нотатка у файлі, CLAUDE.md, Codex AGENTS.md) і показ на картці в Review; 3) лічильник чекбоксів «5/7» на картці.

### 2026-12-02 — зроблено (t3x)

- [x] Відкрита задача: Progress показано відформатованим Markdown (заголовки, чекбокси, списки, клікабельні посилання; текст можна виділяти й копіювати). Поле для редагування з'являється лише після кнопки **Edit**, а **Done editing** зберігає зміни й повертає звичайний вигляд. Якщо агент тим часом дописав щось у Progress, при збереженні його рядки не губляться.
- [x] Агентів попросили (нотатка на початку кожного файлу задачі, `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`) писати кроки чекбоксами і закінчувати Progress блоком `### Result`: 1–3 рядки + посилання.
- [x] Картка в Review (і в Done, приглушено) показує блок Result замість опису та останнього рядка. Відкрита задача показує його вгорі. Якщо блоку немає, картка виглядає як раніше.
- [x] На картці і біля заголовка Progress є лічильник чекбоксів «✓ 5/7» (синій, коли все відмічено).
- [x] Посилання: вебадреси відкриваються в браузері. Документи (md, txt, json, pdf, картинки, Office) відкриваються своєю програмою. Інші файли (скрипти, програми) лише показуються в Провіднику, тобто клік ніколи нічого не запускає.
- [x] Перевірено: `herdr-app check`, розбір Result і лічильника на справжніх задачах (Node), скріншоти карток («2/3», «6/7», блок RESULT з посиланнями) і відкритої задачі. Тестову задачу й тестовий мод видалено.
- [x] Не перевірено руками (потрібен клік мишею): кнопки Edit / Done editing, вигляд Progress у відкритій задачі (він під описом, на скріншот не потрапив), відкриття посилань кліком.

### Result

Progress у відкритій задачі тепер відформатований (редагування — кнопкою Edit), картка в Review показує блок `### Result`, на картках є лічильник «✓ 5/7»; агенти отримали інструкцію. Код: [mods/board/main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>) (відкриється в Провіднику); нотатки: [AGENTS.local.md](<C:/Users/Gelios/.config/herdr-app/AGENTS.local.md>).
