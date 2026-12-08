---
title: Борда: підготувати задачу перед запуском (план, підзадачі)
project: herdr-app
column: review
created: 1796230537104
priority: low
agent: t6k
session: claude:77865df1-edee-480f-b798-2f89aaff00b1
started: 1796717538493
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Ідея №4 з топ-10. Обсяг роботи: M (S — малий, M — середній, L — великий).

- Кнопка «Refine» запускає агента в режимі плану: він переписує опис у «Мета / Кроки / Як перевірити, що готово / Що потрібно від мене» і ставить уточнювальні питання.
- Велику задачу розбиває на підзадачі: нові файли з `parent:`; на картці — «3 з 5 підзадач».
- Людина погоджує план, потім Start.

Чому: Task Master (parse-prd, expand_task), режим плану в Copilot, acceptance criteria в Backlog.md. «Розмиті задачі дають розмиті результати» — третя за частотою скарга. Для не-програміста — найбільший виграш у якості.

Джерело: задача «Аналіз ідей для нашої борди» (herdr-app--analiz-idei-dlia-nashoi-bordy--mx6bvgsd0dd0.md), розділ Progress → «Топ-10 ідей».

## Progress

План і зроблене (Claude Code, t6k, 2026-12-08):
- [x] Формат файлу: нові рядки заголовка `refine: working|ready|approved`, `planner: <термінал>` (хто готує план), `parent: <id>` (підзадача)
- [x] Інструкція для агента-планувальника окремим файлом `mods/board/refine.md` (розділи Мета / Кроки / Як перевірити, що готово / Що потрібно від мене; питання; підзадачі з `parent:`)
- [x] Кнопка «Refine…» у відкритій задачі (To do) і іконка-паличка на картках To do: те саме вікно вибору агента / моделі / effort, але агент лише готує план; задача лишається в To do
- [x] Картка й відкрита задача показують стан плану: MAKING A PLAN / PLAN · N QUESTIONS FOR YOU (+ Answer) / PLAN READY (+ Approve plan) / PLAN APPROVED; у відкритій задачі — поле відповіді агенту прямо з борди, план показано відформатованим (кнопка Edit); у шапці «N plans to approve», у NEXT MOVE — перше питання плану
- [x] Підзадачі: на картці «3 of 5 subtasks» (архівовані теж рахуються як готові), у підзадачі — «Part of “…”», у відкритій задачі список підзадач і «Run N subtasks one by one with…»
- [x] Після Approve: Start пропонує першою сесію, що готувала план (та сама розмова); агент отримує «план затверджено: йди за кроками й пройди перевірки»
- [x] Перевірка: `herdr-app check`, скриншоти всіх станів (фейкові агенти), живий тест із Haiku (план, питання, відповідь, розбиття на 3 підзадачі)
- [x] Нотатки в AGENTS.local.md, рядок «Preparing a task» у ~/.claude/CLAUDE.md і ~/.codex/AGENTS.md

Знахідки по ходу:
- Борда з ~60 задачами малювалася ~52 мс і Herdr обривав малювання («could not be re-rendered — interrupted»; ліміт 50 мс). Причина — розбір текстів кожної картки на кожному малюванні. Тепер розібране кешується по задачі, колонки сортуються раз за малювання: 52 → 25 мс.
- Haiku спершу поставив `refine: ready` до того, як написав план, і раз записав у `parent:` число `created` замість id. Інструкцію уточнено (id тепер прямо в повідомленні), а борда розуміє й такий `parent:`.
- Під час тесту тестова вкладка з автозапуском перезапускалась при кожному збереженні коду і запустила зайві сесії Haiku: їх закрито, дублікатів не з'явилося. Усі тестові задачі, вкладки й фейкові агенти прибрано.
- Не перевірено руками: самі кліки (Approve, Send, Refine у вікні) — агент не може клікати; логіка за ними перевірена через ті самі записи у файл і `hc send`.

**Переробка (2026-12-08, на твоє прохання): спершу вивчити, потім план**
- [x] refine.md: три етапи по черзі — зрозуміти задачу → вивчити те, чого вона стосується (правила проєкту, файли, історія, пов'язані задачі, посилання) → тільки тоді план; новий розділ «Що я з'ясував» після «Мети»; питання лише про те, чого не знайшов сам, з поясненням, що вже перевірив
- [x] Борда: новий стан `refine: studying` → на картці «STUDYING THE TASK», далі «MAKING A PLAN»
- [x] Вікно Refine завжди відкривається з Claude Sonnet
- [x] Посилання в питаннях плану на картці тепер показуються як текст, без розмітки
- [x] Оновлено рядок про «Herdr refine:» у `~/.claude/CLAUDE.md` і `~/.codex/AGENTS.md`, нотатки в AGENTS.local.md
- [x] Живий тест на Sonnet, дві копії справжніх задач: herdr-app (агент знайшов справжні місця в коді, застарілий номер рядка, дублікат задачі) і QASE (знайшов, що основну документацію вже зроблено 2026-12-07, і запитав, що саме потрібно); тестові файли й вкладки прибрано

### Result
Борда вміє готувати задачу перед запуском: «Refine…» → агент спершу вивчає задачу й те, чого вона стосується, потім пише план (Мета / Що я з'ясував / Кроки / Як перевірити / Що потрібно від мене), ставить питання, ділить велику задачу на підзадачі («3 of 5 subtasks»); ти погоджуєш план (Approve), потім Start. Код: [main.js](<C:/Users/Gelios/.config/herdr-app/mods/board/main.js>), інструкція агенту: [refine.md](<C:/Users/Gelios/.config/herdr-app/mods/board/refine.md>), нотатки: [AGENTS.local.md](<C:/Users/Gelios/.config/herdr-app/AGENTS.local.md>).
