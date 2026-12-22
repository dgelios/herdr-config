---
title: Bus 3/5: наглядач, який помічає падіння й зависання
project: Corsair_sources
column: todo
created: 1797937168715
parent: 1797936772903
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

Після кожного виклику знати, чи живі сервіси. Без цього фазер не відрізнить справжнє падіння від звичайної відмови.

## Що я з'ясував

- Сервіси Hub працюють окремими процесами: Device Manager, HWP Software Playback, Tray Manager, сервіс сенсорів, Update Service. Автотести підтверджують, що Hub сам перезапускає сервіси після зупинки ([test_hub_lifecycle.py](<F:/Corsair_sources/olympus_qa/olympus-auto-testing/tests/BE/lifecycle/test_hub_lifecycle.py>)). Тому падіння легко пропустити: треба стежити за номером процесу, а не лише за тим, що він є.
- Зависання буває без падіння. Приклад OL-9586: HWP Software Playback перестає відповідати після кількох `set_device_feature_priority`, хоча процес живий.
- Розрив з'єднання — ще не падіння. Шина навмисно відключає клієнта, коли повідомлення не розібрати ([ClientHandler.cpp](<F:/Corsair_sources/Olympus/bus/OlympusBus/src/lib/bus/ClientHandler.cpp>)).
- Логи сервісів лежать у `%LOCALAPPDATA%\Corsair\iCUE\Logs` і `%ProgramData%\Corsair\iCUE\Logs`. Папка `%LOCALAPPDATA%\Corsair\CrashData\reports` є, але порожня. Чи пишуть туди сервіси Olympus, треба перевірити.
- Для перевірки наглядача є готова утиліта, яка валить процес на вимогу: `Crash tool` в `olympus-auto-testing`.

## Кроки

1. Скласти карту «об'єкт на шині → процес» для Hub і застосунків.
2. Перед прогоном запам'ятати номери процесів, час їхнього старту, розмір логів і вміст папки зі звітами про падіння.
3. Після кожного виклику перевіряти процеси й робити контрольний виклик читання до того самого сервісу з коротким тайм-аутом.
4. Визначати один із п'яти станів: «усе добре», «сервіс упав», «сервіс перезапустився», «сервіс завис», «шина відключила клієнта».
5. Для падіння й зависання зберігати докази: останні виклики, шматок логу, звіт про падіння, якщо він з'явився.
6. Додати офлайн-тести на несправжній шині для кожного з п'яти станів.

## Як перевірити, що готово

- [ ] На тестовій машині запустити наглядача й завалити HWP Software Playback утилітою `CrashHandlerDevelTool.exe`: він повідомляє «сервіс упав» або «сервіс перезапустився» і зберігає докази.
- [ ] Призупинити процес сервісу на 30 секунд: наглядач повідомляє «сервіс завис».
- [ ] Надіслати на шину зіпсоване повідомлення: наглядач повідомляє «шина відключила клієнта», а не «сервіс упав».
- [ ] 10 хвилин без втручання: жодного хибного сигналу.
- [ ] Офлайн-тести проходять.

## Що потрібно від мене

- Нічого (тестова машина: питання 1 в головній задачі)

## Progress
