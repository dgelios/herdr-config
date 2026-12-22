---
title: Оновити копію MCP в olympus_mcp: там ще стара помилка пошуку порту Hub
project: mcp-olympus-bus
column: review
created: 1797341479228
agent: t7n
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Знайдено під час підготовки задачі «Подумати як ще можна покращити Olympus MCP».

**Що не так**

QA працює з копією сервера в `F:\Corsair_sources\olympus_mcp\mcp-olympus-bus\` (експорт гілки `task-olympus-starter-pack`). У цій копії `state_file_stem` (рядок 118 у `mcp_server.py`) досі рахує ім'я файлу стану Hub лише з прямими слешами. Нові збірки Hub на Windows називають файл за шляхом зі зворотними слешами, тому `bus_connect` без `url` не знаходить Hub і пробує стандартний порт 42100. Звіт `F:\Corsair_sources\olympus_mcp\reports\OM-1021-2026-12-02\` це підтверджує.

Виправлення вже злите в `task-olympus-starter-pack` (MR !34, коміт `7e1bf79`; гілка на origin зараз на `14cc873`), але копію в `olympus_mcp` після цього не оновлювали.

**Що зробити**

- Оновити експорт за правилом з `F:\Corsair_sources\olympus_mcp\AGENTS.md`: `git fetch` у `agent-configs`, потім витягти папку через `git archive`, не чіпаючи робочу копію `agent-configs`.
- Прогнати офлайн-тести в оновленій копії.
- Коли Hub запущений, перевірити, що `bus_connect` без `url` пише «Hub port from its bus state file».

## Progress

- [x] Оновлено експорт до `14cc873` через `git archive`; локальних правок у копії не було
- [x] Офлайн-тести: 124 з 124 пройшли
- [x] Живий Hub: `bus_connect` без `url` відповів «Connected to ws://127.0.0.1:42100/ (Hub port from its bus state file)»

### Result
Копію в olympus_mcp оновлено, Hub знаходиться за файлом стану. Уже запущені сесії агентів треба перезапустити. [mcp_server.py](<F:/Corsair_sources/olympus_mcp/mcp-olympus-bus/mcp_server.py>)
