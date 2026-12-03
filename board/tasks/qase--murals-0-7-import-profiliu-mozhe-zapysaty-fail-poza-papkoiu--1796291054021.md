---
title: Murals 0.7: імпорт профілю може записати файл поза папкою Murals
project: QASE
column: todo
created: 1796291054021
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Знайдено під час аналізу коду для задачі «Створити Аксептанс тести для Murals». До аксептанс-набору не входить, бо це не перевірка через інтерфейс, а питання безпеки.

**Що не так**

Файл профілю Murals (`.cuemuralsprofile`) — це архів. Під час імпорту Murals дістає з нього картинки й відео і зберігає їх під тими іменами, які записані в архіві. Ім'я не перевіряється: якщо воно веде в іншу папку, файл буде записано туди. Тобто спеціально зібраний файл профілю може покласти або перезаписати файл поза папкою Murals — з правами користувача. Профілями обмінюються між людьми, тому ризик реальний.

**Де в коді**

Репозиторій `Olympus/murals`, гілка `origin/v0.7`, файл `Murals/src/lib/profiles_storage_serialization/ProfileMediaPacker.cpp`, функція `extractMediaFiles`. Єдина перевірка — що шлях починається з `resources/`.

**Статус**

Підтверджено читанням коду на гілці 0.7. На стенді не відтворювалося. Чи є вже тікет у Jira — не перевірялося.

**Що зробити**

- Перевірити, чи є вже тікет у Jira.
- Вирішити, чи заводити баг до релізу 0.7 (рішення ліда).
- Якщо так — завести баг для розробників Murals із посиланням на файл і функцію.

Контекст: [чернетка аксептанс-кейсів, розділ «Розбіжності та знахідки», Г](<F:/Corsair_sources/QASE/docs/murals-acceptance-cases-draft.md>)

## Progress
