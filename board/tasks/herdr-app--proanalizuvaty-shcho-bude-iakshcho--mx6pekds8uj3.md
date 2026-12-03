---
title: Проаналізувати що буде, якщо тікет є, а сессія в якій він робився видалена
project: herdr-app
column: review
created: 1796250894256
priority: high
agent: t59
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Progress

Розібрав код дошки (`mods/board/main.js`: `agentStates`, `autoMove`, `dispatchQueue`, `queueLine`, `autoLink`) і перевірив на тестовому агенті, як поводиться herdr-core.

- [x] Що вважати «сесією»: термінал агента в Herdr (рядок `agent: t59` у файлі задачі) і розмова самого агента (стенограма Claude Code в `~/.claude/projects/…/<id>.jsonl`)
- [x] Що бачить дошка, коли термінал закрили — по кожній колонці
- [x] Що буде, коли агент вийшов, а PowerShell лишився (перевірено тестом)
- [x] Що буде після перезавантаження і на іншому комп’ютері
- [x] Створити картки на те, що треба зробити

### Що відбувається

**1. Термінал агента закрили** (закрили вкладку чи простір, × в Agents). Сам файл задачі нікуди не дівається: опис, Progress і зроблені зміни в коді лишаються.
- **To do** — нічого не змінюється. Але якщо задача стояла в **черзі** до цього агента — вона чекає вічно; лише на картці написано «agent closed: take it out, start it again».
- **In progress** — картка назавжди лишається в In progress з сірим рядком «agent closed · t59». Вона не потрапляє в NEXT MOVE і в лічильники, кнопок «Go to agent» і «+» нема — легко загубити. Черга за нею теж стоїть.
- **Review** — усе нормально (результат у файлі), але попросити того самого агента доробити вже не можна.
- **Done** — нічого.
- Вихід є і зараз: відкрити задачу → **Start with…** (працює в будь-якій колонці) → новий агент прочитає файл разом із Progress. Але він отримає звичайне «зроби задачу», а не «продовж», і рядок `agent:` перезапишеться — хто робив раніше, не видно.

**2. Агент вийшов (/exit, збій, ліміт), а вкладка лишилась** — найнебезпечніший випадок. Агент працює всередині PowerShell, і після виходу Herdr **лишає останній статус агента** (напр. «idle»). Перевірив тестом: фейковий агент вийшов, у терміналі вже `PS C:\…>`, а статус і далі `idle`; повідомлення з задачею, надіслане туди, «пройшло» успішно, а PowerShell відповів помилкою. Тобто дошка вважає агента живим і вільним: може «віддати» йому задачу з черги (вона переїде в In progress, але ніхто її не робитиме), а «Start with…» пропонує його як вільного.

**3. Після перезавантаження комп’ютера** термінал повертається з тією ж адресою, але вже як порожній PowerShell — дошка покаже «agent exited». Сама розмова Claude Code при цьому ціла 30 днів (потім Claude Code її видаляє), і її можна продовжити `claude --resume <id>` — але дошка не знає id розмови.

**4. Стенограму розмови видалили** (минуло 30 днів або вручну) — на дошку це не впливає ніяк: вона її не читає. Лишається тільки те, що агент записав у Progress. Тому Progress — єдина надійна пам’ять задачі.

**5. Інший комп’ютер** (файли задач синхронізуються через git): `agent: t59` — це адреса на цьому комп’ютері; на іншому під t59 буде інший термінал. Дошка там може показати чужого агента, переставляти картки за його станом і навіть віддати йому задачу з черги. Зараз синхронізується лише цей комп’ютер, тож це стане важливим пізніше.

Адреси не повторюються, поки herdr-core пам’ятає старі термінали (вони йдуть по черзі: t1…t59, t5a…), тож на цьому ж комп’ютері переплутати агентів дошка не повинна.

### Нові картки (To do, high)

- **Борда: агент вийшов, а PowerShell лишився — дошка вважає агента вільним** — [herdr-app--borda-ahent-vyishov-a-powershell-lyshyvsia--mx6q09hxd99q.md](<C:/Users/Gelios/.config/herdr-app/board/tasks/herdr-app--borda-ahent-vyishov-a-powershell-lyshyvsia--mx6q09hxd99q.md>) (випадок 2, перевірений баг)
- **Борда: тікет без живого агента — помітити і дати продовжити** — [herdr-app--borda-tiket-bez-zhyvoho-ahenta-pokazaty-i--mx6q09hyg541.md](<C:/Users/Gelios/.config/herdr-app/board/tasks/herdr-app--borda-tiket-bez-zhyvoho-ahenta-pokazaty-i--mx6q09hyg541.md>) (випадки 1 і 3: видимий стан, Continue with…, продовження тієї самої розмови, черга закритого агента). Перетинається з наявною low-карткою «історія запусків і Continue with…».
- **Борда: адреса агента (t59) дійсна лише на своєму комп’ютері** — [herdr-app--borda-adresa-ahenta-pryviazana-do--mx6q09hzvy9o.md](<C:/Users/Gelios/.config/herdr-app/board/tasks/herdr-app--borda-adresa-ahenta-pryviazana-do--mx6q09hzvy9o.md>) (випадок 5)

Код дошки не змінював. Тестовий термінал (t5b) прибрав.

### Result
Якщо сесію закрили, файл задачі і Progress цілі, але задача тихо застрягає в In progress або в черзі. Гірший випадок — агент вийшов, а PowerShell лишився: дошка вважає його вільним і може віддати йому задачу (перевірено тестом).
Створено 3 картки з high-пріоритетом: [агент вийшов](<C:/Users/Gelios/.config/herdr-app/board/tasks/herdr-app--borda-ahent-vyishov-a-powershell-lyshyvsia--mx6q09hxd99q.md>), [тікет без агента](<C:/Users/Gelios/.config/herdr-app/board/tasks/herdr-app--borda-tiket-bez-zhyvoho-ahenta-pokazaty-i--mx6q09hyg541.md>), [адреса на іншому комп’ютері](<C:/Users/Gelios/.config/herdr-app/board/tasks/herdr-app--borda-adresa-ahenta-pryviazana-do--mx6q09hzvy9o.md>).
