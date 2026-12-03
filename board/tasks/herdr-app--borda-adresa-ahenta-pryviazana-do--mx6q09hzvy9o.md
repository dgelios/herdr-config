---
title: Борда: адреса агента (t59) дійсна лише на своєму комп’ютері
project: herdr-app
column: todo
created: 1796251906583
priority: low
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ви перенесли дошку з робочого комп’ютера на ноутбук. У картці записано, наприклад, агента t59. На ноутбуці той самий короткий номер може належати зовсім іншому агенту. Його стан тоді з’явиться в картці, а повідомлення з черги можуть піти йому.

Короткий номер має значення лише на тому комп’ютері, який його видав. Збіг номерів у перевірці з тестовими даними виявився достатнім для помилкового зв’язку.

**Як перевірити виправлення**

На двох тестових машинах або в моделі двох машин створити різних агентів з однаковим номером. Після перенесення картки друга машина має розпізнати, що виконавець з іншого комп’ютера. Локальний агент не повинен отримати чуже завдання.

[Пункт 7 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 1284 · mods/board/main.js, рядок 1437.

**Попередні спостереження**

**Ризик (не перевірено на ділі, висновок з коду і з того, як працює синхронізація).** Файли задач синхронізуються через git (`dgelios/herdr-config`, `sync.ps1`), а рядок `agent: t59` — це адреса термінала **на тому комп’ютері**, де працював агент. Адреси йдуть по черзі (t1, t2 … t59, t5a …) і на іншому комп’ютері `t59` — зовсім інший термінал, можливо інший живий агент.

Якщо дошку відкрити на другому комп’ютері:
- картка покаже стан чужого агента («working», «needs you»), «Go to agent» / «Answer» відкриють чужий термінал;
- дошка сама переставлятиме картки (In progress ↔ Review) за станом чужого агента;
- черга (`queued: t59`) піде чужому агенту — він отримає «Herdr task: …» і почне робити;
- обидві дошки одночасно переписують ті самі файли → конфлікти при синхронізації.

Те саме можливе на одному комп’ютері, якщо herdr-core почне нумерацію заново (переустановка, скинутий стан).

Зараз синхронізується лише DESKTOP-9SK3T9L, тож це стане важливим, коли дошку запустять на другому комп’ютері.

**Що зробити:** при записі `agent:` / `queued:` додавати, на якому комп’ютері і який саме термінал: напр. `agent_machine: DESKTOP-9SK3T9L` і `agent_created: <created_ms з hc get>` (адреса + час створення однозначно вказують на термінал). Дошка зіставляє задачу з агентом лише коли комп’ютер і час створення збігаються; інакше — «агент на іншому комп’ютері», нічого не рухає і не надсилає.

Знайдено в задачі «Проаналізувати що буде, якщо тікет є, а сессія в якій він робився видалена» (herdr-app--proanalizuvaty-shcho-bude-iakshcho--mx6pekds8uj3.md), розділ Progress.

## Progress
