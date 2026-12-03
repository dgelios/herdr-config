---
title: Створити Аксептанс тести для Murals
project: QASE
column: review
created: 1796287528374
priority: high
agent: t5k
session: claude:ac97d406-69e7-4dfb-a723-66314961b7f3
started: 1796287965311
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Скоро реліз, а ми нічого не встигаєм.
Треба зробити аксептанс тести для валідації апки муралів, що все працює добре.
Ти маєш діякти як досвідчений TOP TIER тестувальник.
ТОбі треба проаналізувати тести в QASE, репозиторій F:\Corsair_sources\Olympus\murals, F:\Corsair_sources\Olympus\murals-ui, F:\Corsair_sources\Olympus\renderer.
Якщо ще якісь репозиторії потрібні для муралів - теж проаналізуй.
І склади список аксептанс тестів в папку https://app.qase.io/project/OLYMPUS?suite=42
Тестування Муралів треба виконувати через UI.

Для прискорення та кращих результатів використовуй субагентів на опусі.

## Progress

- [x] Оновлено локальну копію специфікації (279 сторінок, 13 сторінок Murals)
- [x] Перевірено ціль: сьют 42 «01. Acceptance» (Murals APP) порожній; у сьюті 40 «00. Functional» — 98 кейсів (979–1076)
- [x] Уточнення від ліда: реліз — **0.7**. Гілки `origin/v0.7` (murals, murals-ui, hub, device-manager) відгалужені від master 25–26.11 і містять лише виправлення, тож аналіз master чинний; різницю враховую окремо
- [x] Специфікація: 29 вимог на 13 сторінках, 49 правил критичні для релізу, 34 неоднозначності
- [x] Qase: 98 функціональних кейсів у сьюті 40, типу Acceptance у проєкті немає, 16 сценаріїв без кейсів
- [x] Jira (прочитано головною сесією): 41 відкритий тікет Murals; гарячі зони — передача керування підсвіткою, встановлення/видалення, сон/пробудження
- [x] murals-ui: карта інтерфейсу; Marketplace, пошук/сортування ефектів, тост про перехоплення підсвітки в коді відсутні
- [x] Аналіз субагентами на Opus: murals (бекенд), renderer + суміжні репозиторії (hub, device-manager, маніфести пристроїв, live frame bridge) — завершено; 30 ризиків для релізу
- [x] Чернетка аксептанс-кейсів: [murals-acceptance-cases-draft.md](<F:/Corsair_sources/QASE/docs/murals-acceptance-cases-draft.md>) — 50 кейсів (212 кроків; High 31, Medium 18, Low 1) у 8 підсьютах + 6 кейсів `[MUTE]` для функцій, яких немає в коді 0.7; перевірено на заборонені формулювання
- [x] Контроль Qase перед записом: сьют 42 порожній; за останні 2 дні жоден кейс Murals не змінювався (останні зміни в проєкті — 01.12, сьюти 321/322)
- [x] Окремі проблеми винесено в нові задачі на дошці: «Murals 0.7: імпорт профілю може записати файл поза папкою Murals» (безпека, підтверджено читанням коду) і «Monitoring: сповіщення з підсвіткою, імовірно, не вмикає жодного пристрою» (не перевірено на стенді)
- [x] Погодження чернетки лідом (правило воркспейсу: у Qase не пишемо до погодження) — 03.12 погоджено: усі 50 кейсів, 6 `[MUTE]` в окремому підсьюті, 8 підсьютів за темами
- [x] У сьюті 42 створено підсьюти 323–331 (00…08); запис кейсів почато з id 1519
- [x] Записано ACC-01…39 → кейси 1519–1557 по порядку (підсьюти 323–328)
- [x] Запис у сьют 42 і звірка через API: 56 кейсів 1519–1574 (50 аксептанс + 6 `[MUTE]`), 236 кроків; поля, сьюти й кількість кроків збігаються з чернеткою; нічого наявного не змінено
- [x] У чернетку додано розділ «Результат запису в Qase» з таблицею відповідності (ACC-NN → кейс 1518 + NN)
- [ ] Лід: відкрити один кейс у веб-інтерфейсі Qase (наприклад https://app.qase.io/case/OLYMPUS-1519) і підтвердити, що він виглядає правильно
- [ ] Лід: замьютити руками кейси 1569–1574 у підсьюті 331 (через API це не працює)

### Result

У Qase записано 50 аксептанс-кейсів Murals 0.7 (212 кроків, усе через інтерфейс; High 31 / Medium 18 / Low 1) у 8 підсьютах сьюту 42 та 6 кейсів `[MUTE]` для вимог, яких немає в коді 0.7 — кейси 1519–1574.
Лишилося руками: глянути один кейс у веб-інтерфейсі й замьютити 1569–1574. Очікувані падіння та знахідки — у чернетці.
https://app.qase.io/project/OLYMPUS?suite=42 · [чернетка і знахідки](<F:/Corsair_sources/QASE/docs/murals-acceptance-cases-draft.md>)
