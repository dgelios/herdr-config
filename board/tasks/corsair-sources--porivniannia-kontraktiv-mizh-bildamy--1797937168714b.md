---
title: Bus 2/5: порівняння контрактів між білдами
project: Corsair_sources
column: todo
created: 1797937168714
parent: 1797936772903
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

Для двох білдів або двох гілок отримати звіт, що змінилося на шині: які методи, параметри й сигнали додали, прибрали чи змінили, і що з цього може зламати застосунки.

## Що я з'ясував

- У репозиторії шини вже є утиліта порівняння контрактів [cidl-diff](<F:/Corsair_sources/Olympus/bus/OlympusBus/src/bin/cidl-diff/AstComparator.h>). Вона ділить зміни на «ламає», «сумісно» й «інформація». Готового файлу програми на цій машині я не знайшов, а для збірки потрібні інструменти C++, яких у командному рядку немає. Припущення: беремо її правила поділу, а порівнюємо власні каталоги.
- Зміни між релізами помітні. Наприклад, у `.cidl` Device Manager між v0.6 і v0.7 додано 788 рядків і прибрано 197.
- У назві пакета білда є версія, але коміту я там не знайшов, і тегів у репозиторіях немає. Тому точно прив'язати білд до коміту поки нема як. Чи дає це Jenkins, я не перевіряв.
- Тому джерел два: каталог, знятий із встановленого білда (точно каже, які методи є), і `.cidl` з гілки або коміту (типи й сигнали).
- У команди автоматизації є схожа робота OL-10214: вона шукає зміни в комітах, щоб оновлювати автотести. Наш звіт порівнює саме білди.

## Кроки

1. Зберігати каталог кожного білда в папку з версіями застосунків у назві. Версії брати з Hub.
2. Написати порівняння двох каталогів. Правила: прибрали метод або додали обов'язковий параметр — «ламає»; додали метод або необов'язковий параметр — «сумісно».
3. Дати порівнювати дві гілки чи два коміти без запущеного Hub.
4. Звірити правила з `AstComparator.cpp`, щоб «ламає» означало те саме, що в розробників.
5. Перевірити, чи можна взяти коміт білда з Jenkins (доступ у `tools/_JENKINS_ACCESS`). Якщо так, додати його до знімка, якщо ні, записати це в README.
6. Вивести звіт у Markdown: спершу «ламає», далі решта, з назвою застосунку.

## Як перевірити, що готово

- [ ] Порівняти гілки v0.6 і v0.7 Hub: у звіті є зміни, і три довільні з них збігаються з `git diff` файлів `.cidl`.
- [ ] Порівняти каталог із самим собою: «змін немає».
- [ ] Прибрати метод у копії каталогу: звіт показує його як «ламає».
- [ ] У звіті видно, для яких застосунків типи взято з гілки, а не з точного коміту.

## Що потрібно від мене

- Нічого (питання про OL-10214 — у головній задачі)

## Progress
