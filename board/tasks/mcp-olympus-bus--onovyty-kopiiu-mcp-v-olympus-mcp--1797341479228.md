---
title: Оновити копію MCP в olympus_mcp: там ще стара помилка пошуку порту Hub
project: mcp-olympus-bus
column: todo
created: 1797341479228
---
Знайдено під час підготовки задачі «Подумати як ще можна покращити Olympus MCP».

**Що не так**

QA працює з копією сервера в `F:\Corsair_sources\olympus_mcp\mcp-olympus-bus\` (експорт гілки `task-olympus-starter-pack`). У цій копії `state_file_stem` (рядок 118 у `mcp_server.py`) досі рахує ім'я файлу стану Hub лише з прямими слешами. Нові збірки Hub на Windows називають файл за шляхом зі зворотними слешами, тому `bus_connect` без `url` не знаходить Hub і пробує стандартний порт 42100. Звіт `F:\Corsair_sources\olympus_mcp\reports\OM-1021-2026-12-02\` це підтверджує.

Виправлення вже злите в `task-olympus-starter-pack` (MR !34, коміт `7e1bf79`; гілка на origin зараз на `14cc873`), але копію в `olympus_mcp` після цього не оновлювали.

**Що зробити**

- Оновити експорт за правилом з `F:\Corsair_sources\olympus_mcp\AGENTS.md`: `git fetch` у `agent-configs`, потім витягти папку через `git archive`, не чіпаючи робочу копію `agent-configs`.
- Прогнати офлайн-тести в оновленій копії.
- Коли Hub запущений, перевірити, що `bus_connect` без `url` пише «Hub port from its bus state file».

## Progress
