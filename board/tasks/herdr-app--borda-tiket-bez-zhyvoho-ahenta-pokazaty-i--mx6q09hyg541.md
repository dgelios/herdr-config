---
title: Борда: тікет без живого агента — помітити і дати продовжити
project: herdr-app
column: todo
created: 1796251906582
priority: high
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

**Що не так.** Коли термінал агента закрили (закрили вкладку/простір, × в Agents, `terminal.kill`), задача, над якою він працював, тихо застрягає:
- **In progress** — картка лишається там назавжди з сірим рядком «agent closed · t59». Вона не потрапляє в NEXT MOVE і в лічильники в заголовку, кнопок «Go to agent» і «+» нема. Легко не помітити.
- **Черга** для закритого агента — задачі в To do з `queued:` чекають вічно (рядок «agent closed: take it out, start it again» видно лише на самій картці). Задачі «після неї» в черзі теж стоять.
- **Review** — нормально (результат у файлі), але попросити того самого агента доробити вже не можна.
- «Start with…» у відкритій задачі працює й зараз, але новий агент отримує звичайне повідомлення «read this file and do the task», не «продовж»; рядок `agent:` перезаписується — хто робив раніше, губиться.

**Що зробити:**
1. Стан «агента нема» для In progress — помітний: колір/смужка, потрапляє в NEXT MOVE і в лічильник заголовка («N без агента»).
2. На такій картці кнопки: **Continue with…** (новий агент з повідомленням «продовж за файлом: спершу прочитай Progress, там зроблене») і **Back to To do**.
3. Якщо стенограма старої сесії ще є — запропонувати **продовжити ту саму розмову**: Claude Code зберігає сесії в `~/.claude/projects/<папка>/<id>.jsonl` (видаляє через 30 днів, налаштування `cleanupPeriodDays`), продовження — `claude --resume <id>` у тій самій папці; Codex — `~/.codex/sessions/…`, `codex resume <id>`. Сесію знайти за першим повідомленням з `Herdr task: …--<id задачі>.md` (просто пошук за id задачі дає кілька сесій, бо id згадується і в інших розмовах) — або одразу записувати в файл задачі рядок `session:` при запуску.
4. Черга закритого агента: тост «агент закритий, N задач у черзі» і кнопка перекинути їх іншому агенту або в звичайний To do.
5. Не губити історію: попередні `agent:` зберігати (напр. рядок `agents: t3w, t59` або подія в Progress).

Перетинається з задачею «Борда: історія запусків і «Continue with…» для закритого агента» (herdr-app--borda-istoriia-zapuskiv-i-continue-with--mx6da8pfksl8.md, low): ця картка — про застряглі тікети і Continue; історію запусків можна лишити там.

Знайдено в задачі «Проаналізувати що буде, якщо тікет є, а сессія в якій він робився видалена» (herdr-app--proanalizuvaty-shcho-bude-iakshcho--mx6pekds8uj3.md), розділ Progress.

## Progress
