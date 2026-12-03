---
title: Через зміну однієї картки дошка двічі перечитує всі задачі
project: herdr-app
column: review
created: 1796289489933
agent: t5p
session: claude:d2668806-cbab-4d27-876d-bb037667610b
started: 1796300035694
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Агент дописав один рядок у Progress. Щоб показати його, кожна відкрита копія дошки двічі переглядає всю папку задач і читає файли по одному. Витрати зростають разом із дошкою, навіть якщо змінюється та сама одна картка.

**Що показала перевірка**

У тесті на 49 картках одна зовнішня зміна після початкового завантаження спричинила 98 читань карток і ще два читання списку проєктів. Це 100 запитів на одну копію дошки. Лічильник фіксував звернення до файлового API. Частину даних система могла взяти з кешу.

**Як перевірити виправлення**

Порахувати читання після зміни одного відомого файлу на вже відкритій дошці. За звичайного сповіщення має оновитися змінена картка без повторного обходу всієї папки. Окремо перевірити створення, видалення, перейменування й відновлення після пропущених сповіщень.

[Пункт 26 у звіті рев’ю](../review-2026-12-03.md). Для виконавця — mods/board/main.js, рядок 1741.

## Progress

- [x] Причина: `watchLoop` після кожного сповіщення робив повний `reload()`, а наступний виток циклу — ще один (перед новим `watchFolder`). Плюс сповіщення про будь-які файли в `board/` (огляди, архів) теж давали повне перечитування.
- [x] Виправлення в `mods/board/main.js`: `applyPaths()` читає лише файли, названі в пакеті; список папки — тільки коли пакет називає саму `tasks/`; повне читання — лише на старті, при корені `board/` у пакеті, шляху поза ним або половинчастому перейменуванні.
- [x] Наступне `watchFolder` стартує одразу після сповіщення, ще до читання. Папка не лишається без стеження, тож повне перечитування при кожному новому стеженні більше не потрібне. Сповіщення, які приходять під час збереження дошкою власної зміни, не губляться: їх обробляють після збереження. Раніше їх пропускали.
- [x] `herdr-app check mods/board` проходить, `herdr-app status` без помилок.
- [x] Живий замір у Herdr: 6 відкритих копій дошки, 56 карток, тимчасовий лічильник звернень до файлового API (після заміру прибраний). Шляхи приходять у формі `\\?\C:\...`, нормалізація їх розбирає.
  - зміна однієї картки: по 1 читанню на копію. До виправлення було ~2 × 57;
  - створення: 1 читання. Наступний пакет, де є лише папка `tasks`: 1 перегляд списку без читання карток;
  - перейменування: 2 читання (стара й нова назва), карток так само 56/57. Видалення: 1 читання, картка зникає;
  - `projects.json`: 1 читання. Файли деінде в `board/` (архів, огляди): 0 читань;
  - пропущені сповіщення: після 3000 файлів у `board/zz-flood` Herdr надіслав пакет із коренем `board/`. Кожна копія один раз перечитала все (57 читань) і відновилася. Тестові файли видалено.
- Не перевірено: Herdr міг би забрати стеження в проміжку між сповіщенням і новим `watchFolder`, а сповіщення на кшталт `watchFolder` відхилено — такий проміжок неможливо створити штучно. На відмову спрацює запасне опитування раз на 5 с, як і раніше.
- Окрема задача: [власні дії дошки після кожного запису перечитують усю папку](herdr-app--vlasni-dii-doshky-perechytuiut-vsiu--1796300409583.md). Найдорожчий випадок — `autoMove` у кожній копії.

### Result
Після зовнішньої зміни дошка читає лише змінені файли: 1 читання на копію замість ~2 × (карток + 1). Повне перечитування — тільки на старті й коли Herdr повідомляє про втрачені зміни. Код: [main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>) (`applyPaths`, `watchLoop`).
