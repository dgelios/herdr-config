---
title: Ревью функціоналу та фікс багів борды.
project: herdr-app
column: review
created: 1796288014211
priority: high
agent: t5m
started: 1796288095180
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Треба проревьювити код нашого UI в Herdr та нашої борди повністю, та надатис писок проблем.
C:\Users\Gelios\.config\herdr-app

## Progress

- [x] Переглянути код борди, власні моди інтерфейсу, макет і комбінації клавіш.
- [x] Перевірити знайдені сценарії та записати список проблем із пріоритетами.

Перевірено шість власних модів. Усі пройшли `herdr-app check`. На тестових даних виконано 29 перевірок проблемної поведінки та три контрольні сценарії. У звіті вказані умови, наслідки, місця в коді та три раніше зареєстровані картки.

- [x] Оформити кожну з 24 проблем окремою карткою з прикладом і перевіркою виправлення.

Додано 21 картку та доповнено три наявні. Перевірено, що 24 посилання у звіті ведуть до різних карток проєкту herdr-app у колонці To do. У кожної є опис наслідку для людини та спосіб перевірити виправлення.

- [x] Окремо перевірити стабільність і швидкодію. Виміряно побудову дошки з 25, 49, 100 та 200 картками, підраховано читання файлів і звернення панелі вкладок. Відтворено два помилкові переходи в Review. Додано п’ять окремих карток у To do.

### Result

У звіті 29 проблем з окремими картками. Пункти 25–29 містять вимірювання швидкодії та два випадки передчасної здачі роботи. [Відкрити звіт і картки](<C:/Users/Gelios/.config/herdr-app/board/review-2026-12-03.md>).
