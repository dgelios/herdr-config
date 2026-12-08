---
title: Борда: дати задачу агенту в тій самій сесії
project: herdr-app
column: done
created: 1796231943919
agent: t3x
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Реалізувати додавання задачі в ту саму сесію (до агента, що вже працює), розглянути різні варіанти. Інколи просто треба в тій самій сесії робити дрібні задачки.

## Progress

- 2026-12-02 (t3x, Claude Code): почав. Варіанти, що розглядаю:
  1. «Start with…» → розділ «Running agents»: вільному агенту задача йде одразу, зайнятому — у чергу.
  2. Черга: борда сама надсилає задачу, коли агент закінчив поточну роботу.
  3. «+» на картці агента: коротка нова задача тому самому агенту в один крок.
  4. Агент сам додає задачу на борду — це вже задача «Борда: швидко додати задачу звідусіль».
  5. Прохання доробити ту саму задачу — це задача «Борда: відповідати агенту й просити доробку з картки».
  Роблю 1–3.

### 2026-12-02 — зроблено (t3x)

- [x] «Start with…» (у відкритій задачі і значок ▷ на картках To do) спершу показує **агентів, що вже працюють**: спочатку з простору задачі, потім з її проєкту, вільні нагорі. Агента названо так, як у списку Agents (тема розмови). Далі, як і раніше, — нова сесія.
- [x] Вільному агенту задача йде одразу: файл переходить в In progress, а агент отримує «Herdr task: …» у своїй сесії.
- [x] Зайнятому агенту задача стає в чергу: картка лишається в To do з рядком «queued for … · #2 in line · after its turn» і × щоб прибрати. Борда сама надсилає наступну задачу, коли агент закінчив і його попередня задача пішла в Review. Ту саму задачу борда не надсилає двічі, навіть коли відкрито дві борди.
- [x] «+» на картці з агентом (In progress, Review) і кнопка «New task for it» у відкритій задачі: коротке вікно на один рядок, Enter — і задача (в тому ж проєкті) йде цьому агенту одразу або в чергу.
- [x] Дрібні виправлення поведінки: щойно передана задача не стрибає одразу в Review; задача в Review не показує «working», коли її агент робить уже іншу задачу.
- [x] Перевірено наживо з тестовим агентом: дві задачі з черги пішли по одній, кожна рівно один раз, і кожна після роботи потрапила в Review. Скріншоти меню, вікна «New task for…», рядка черги. Тестові задачі й агента видалено.
- [ ] Не перевірено руками (потрібен клік): вибір агента в меню і Enter у вікні «New task for…» зі справжнім агентом.
- Не робив (це окремі задачі на борді): агент сам додає задачу на борду — «швидко додати задачу звідусіль»; прохання доробити ту саму задачу — «відповідати агенту й просити доробку з картки».
- Обмеження: черга працює, поки борда відкрита хоч десь (після першого відкриття панель Board живе до перезапуску Herdr).

- [x] Доробка за проханням: у вікні «Start with…» серед запущених агентів тепер лише агенти проєкту з поля Project (простір названий як проєкт або агент працює в папці проєкту). Якщо проєкт не вказано, видно всіх. Кнопка «Start with…» бере проєкт, щойно введений у відкритій задачі.

- [x] Доробка: агенти в цьому списку (і в підказках, рядку черги, вікні «New task for…») тепер названі так само, як у вікні Agents (назва вкладки або тема розмови агента). Перевірено скріншотами для CCProjects і herdr-app.

### Result

Задачу тепер можна дати агенту в його ж сесії: через «Start with…» → Running agents (лише агенти проєкту задачі), або «+» на картці агента (коротка задача одним рядком). Зайнятому агенту задача стає в чергу, і борда надсилає її, коли агент звільниться. Нотатки: [AGENTS.local.md](<C:/Users/Gelios/.config/herdr-app/AGENTS.local.md>).
