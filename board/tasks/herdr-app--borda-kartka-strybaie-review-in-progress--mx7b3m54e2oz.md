---
title: Борда: картка стрибає Review → In progress → Review, коли агент сам ставить Review
project: herdr-app
column: todo
created: 1796287334872
priority: none
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Агент здав готову роботу. Ви вже бачите картку в «Review», але, поки він дописує останнє повідомлення в чаті, вона повертається в «In progress». За кілька секунд вона може знову опинитися на перевірці.

У цей момент складно зрозуміти, чи вже можна перевіряти результат. Повернення в роботу відбулося і з карткою цього рев’ю під час його завершення.

**Як перевірити виправлення**

Поки агент дописує підсумок одного й того самого завдання, картка має залишатися в «Review». Окремо перевірити справжнє повернення на доопрацювання новим ходом.

[Пункт 10 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 1349.

**Попередні спостереження**

Що бачив: агент (єдина відкрита задача в нього) пише в файл `column: review`, але ще дописує відповідь — його статус «working». Дошка (`autoMove`, правило «Review → In progress, коли агент знову працює») одразу повертає картку в In progress, а коли хід агента закінчується — знову в Review. Картка кілька секунд «стрибає»; якщо агент після цього довго пише підсумок, вона весь цей час у In progress.

Де: `mods/board/main.js`, `autoMove()`: гілка `task.column === "review" && s.status === "working" && linked.get(s.address) === 1`.

Як можна виправити: повертати в In progress лише тоді, коли агент почав **новий** хід після того, як картка потрапила в Review (напр. запам'ятати, коли файл став `review`, і порівняти з `working_since` вкладки).

Знайдено під час задачі herdr-app--borda-tiket-bez-zhyvoho-ahenta-pokazaty-i--mx6q09hyg541.md (тест з Haiku: обидві тестові картки так поводились).

## Progress
