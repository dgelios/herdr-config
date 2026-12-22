---
title: Bus 5/5: перший прогін на тестовій машині і розбір знахідок
project: Corsair_sources
column: todo
created: 1797937168717
parent: 1797936772903
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

Прогнати фазер на справжньому білді й отримати список підтверджених проблем, з яких видно, що варто заводити в Jira.

## Що я з'ясував

- На стендах команди (1.1–1.11, Lenovo, Mac) ідуть автотести через Jenkins. Фазер під час такого прогону зіпсує його результати, тому потрібен час, коли стенд вільний.
- Відомі проблеми треба відсіяти, щоб не заводити вдруге: OL-9586 (зависання HWP Software Playback), OL-9466 і OCA-163 (хибний `describe`), OL-11214 (`unsubscribe` без `signal`), OL-10062 (вигляд кодів помилок).

## Кроки

1. Перевірити, що на машині є Python і працює потрібний білд. Скопіювати туди інструмент і додати ім'я машини до дозволених.
2. Зберегти стан: каталог, версії, налаштування Hub і застосунків, профілі.
3. Прогнати групу «читання» на всіх п'яти шинах.
4. Переглянути результат. Якщо все під контролем, прогнати групу «зміна з поверненням».
5. Кожне падіння й зависання повторити тричі окремою командою. Те, що не повторюється, позначити окремо.
6. Звірити з Jira, прибрати відомі баги, для нових написати чернетки. У Jira нічого не створювати без вашого погодження.
7. Повернути стан машини й записати звіт: що прогнали, що пропустили і чому.

## Як перевірити, що готово

- [ ] У звіті є таблиця: скільки методів викликано, скільки пропущено й чому, для кожної з п'яти шин.
- [ ] Кожна проблема має команду повтору, і ця команда спрацьовує у вас на тестовій машині.
- [ ] Для нових проблем є чернетки багів, для відомих — посилання на тікет.
- [ ] Після прогону Hub і застосунки відкриваються, налаштування й профілі такі самі, як до нього.

## Що потрібно від мене

- Нічого, крім тестової машини (питання 1 в головній задачі)

## Progress
