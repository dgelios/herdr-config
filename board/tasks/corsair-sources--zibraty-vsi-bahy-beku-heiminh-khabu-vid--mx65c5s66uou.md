---
title: Зібрати всі баги беку геймінг хабу від фронтовиків та проаналізувати чому ми їх пропустили.
project: Corsair_sources
column: done
created: 1796217189702
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

В багах по беку геймінг хабу в назві є префікс "CLONE "
А також до них прилінковані баги зі спейсу "OG"
Приклад -   https://corsairrnd.atlassian.net/browse/OL-10391

1. Треба знайти такі таски описані вище. З будь яким статусом.
2. зібрати їх список в https://docs.google.com/spreadsheets/d/1zf8eX3IFZGvxcCu25hmcbsWE1fgjASA1ZtD6teykihM/edit?gid=0#gid=0
3. в таблиці додати колонку з коментарем суті багів
4. додатково додати колонку де буде результат аналізу чи покрито це автотестами і якщо ні - то чи можливо покрити. Єкщо є - аналізувати MR.
5. додатково додати колонку де буде проаналізовано як можна було мануальному тестувальнику це спіймати та який кейс з UI призведе до виявлення баги. Єкщо є - аналізувати MR.

АНаліз 4 та 5 має виконуватись окремими субагентами в залежнгості від кількості таких тікетів. Аналіз 4 та 5 має виконуватись виключно після моєї згоди.

## Progress

### 2026-12-02 — Claude Code

- [x] 1. JQL `project = OL AND summary ~ "CLONE"` → 28 тікетів. 27 мають issue link на OG; OL-10271 лінку не має, але OG-367 згадано в описі — теж включено.
- [x] 2. Список із 28 рядків записано в Sheet1 (A1:P29): OL/OG з гіперлінками, назва, префікс OG, фактична сторона, статуси, пріоритет, репортер OG, parent story, дата. Заголовок закріплено, фільтр увімкнено.
- [x] 3. Колонки «Суть баги» (M) та «Умови відтворення» (N) заповнено з описів і коментарів OL+OG.
- [ ] 4–5. Колонки O і P створено, вони порожні. Аналіз чекає на згоду користувача.
- Користувач погодив аналіз 4–5 для всіх 28 тікетів. Запущено 6 субагентів: 3 групи × (крок 4, крок 5).
- За запитом користувача з таблиці прибрано всю інформацію про оригінали OG. Назви тепер повні, з «CLONE - ». Нова розкладка: A №, B тікет, C назва, D фактична сторона, E статус, F пріоритет, G parent story, H створено, I суть, J умови, K крок 4, L крок 5.

Фактична сторона за коментарями: BE (у т.ч. змішані) — 12; невідомо або не підтверджено — 5; FW — 7; FE або не баг — 4.

- [x] 4. Колонку K (автотести) заповнено для всіх 28 тікетів. Покриття, яке ловить саму багу, зараз є лише для BE-частини OL-9584 і OL-10591. Оцінка, чи можна покрити: «Так» — 9, «Частково» — 17, «Ні» — 2 (OL-9838 і OL-9839, обидва FW).
- [x] 5. Колонку L (як мануальний QA міг спіймати + UI-кейс + чи був кейс у Qase) заповнено для всіх 28. Qase перевірено за снапшотом від 2026-11-23, прогони не дивились.

Системні причини пропусків:
- Автотести натискають клавіші через Injection Manager прямо в DM. На Flag Based Marshall SD дії виконує FW, тож цілий клас багів виконання автотести не бачать. Потрібен device-in-the-loop: фізичний натискач або HID.
- Тести перевіряють round-trip set→get→restart, а не ефект. Readback проходить, навіть коли FW не застосував налаштування.
- Оракул брали з маніфесту, а не зі спеки. В OL-11135 баг закріплений у тестових даних (protected_keys), в OL-10948 у тестах старий знімок маніфесту.
- Немає FE e2e для Gaming Hub і немає автоматизації sleep/lock.
- Мануальні кейси не охоплюють переходи станів: рестарт app, зміна одразу після перемикання профілю, режим OFF→ON без зміни профілю, factory reset → зміна → reconnect.
- Не перевіряються комбінації: Game Mode × призначення, polling rate, шорткати. Матриця розкладок неповна: є лише NA, без UK/JP.
- Оракули слабкі: «гучність зросла» не ловить дубль; перевірка значення в UI замість фізичної поведінки; перевірка 1–2 клавіш замість усіх.
- Кроки «перемкнути профіль / replug» перед перевіркою маскують баг.
- В OL-10211 кейс 606 у Qase був, але регресію на 0.6.374 пропустили на прогоні.

### 2026-12-02 — пошук дублів (Claude Code)

- [x] За запитом користувача 3 субагенти шукали в Jira (усі проєкти) раніше заведені тікети з тим самим дефектом. Результат у колонці M «Раніше заведені дублі (наші тікети)». Там лише тікети OL та ICUE5, OG не згадується.
- Наш бік завів той самий дефект раніше:
  - дубль — 6: OL-9481←OL-8994, OL-9583←OL-8472, OL-9969←OL-9819, OL-10271←OL-9998/OL-10127, OL-10343←OL-10244, OL-10945←OL-10720;
  - ймовірний дубль — 4: OL-9584←OL-9292, OL-10947←OL-9327 (повернувся в 0.7), OL-10391←OL-9859, OL-11054←OL-10244.
- Причина та сама, що в іншої баги з цього списку: OL-9839 (як OL-9838), OL-11116 (як OL-10948), OL-11135 (як OL-9840).
- Для решти дублів не знайдено, лише пов'язані тікети.
