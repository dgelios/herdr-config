---
title: Скіл для аналізу активностей команди тестувальників.
project: Corsair_sources
column: todo
created: 1796246328384
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Треба скіл по якому агент буде аналізувати слак та джиру на предмет активностей конкретного тестувальника або всієї команди тестувальників.
Приклад - я кажу "що за останні 2 дні робив тестувальник_1?"
Агент йде в слак, читає всі повідомлення від тестувальник_1, потім йде в джиру і шукає всі дії по всім тукетам, які робив тестувальник_1. 
І дає саммері по активності тестувальника.
Або це саме робить, але по всім тестувальникам з команди.
Список тестувальників буде зберігатись в окремому файлі.

## Progress
