# Мої налаштування Herdr

Тут лише мої власні файли з `~/.config/herdr-app`: налаштування, клавіші, мій layout,
мої панелі (mods), дошка задач. Решту Herdr створює сам (список у `.gitignore`).

## Синхронізація

Відбувається сама: при вході у Windows і кожні 15 хвилин (завдання Windows «Herdr settings sync»).
Зберігає зміни з цього компа, забирає зміни з іншого і відправляє все на GitHub.
Журнал: `sync.log`. Якщо щось не вийшло, Windows покаже сповіщення.

Синхронізувати одразу (наприклад, перед тим як пересісти за інший комп):

```powershell
& "$HOME\.config\herdr-app\sync.ps1"
```

## Новий комп

1. Встанови Herdr, запусти його один раз і закрий.
2. У PowerShell:

   ```powershell
   cd "$HOME\.config\herdr-app"
   git init -b main
   git remote add origin https://github.com/dgelios/herdr-config.git
   git fetch origin
   git reset --hard origin/main
   git branch -u origin/main
   ```

   (якщо git попросить увійти в GitHub, відкриється браузер)
3. Увімкни автоматичну синхронізацію на цьому компі:

   ```powershell
   & "$HOME\.config\herdr-app\sync-schedule.ps1"
   ```
4. Запусти Herdr і перемкнись на свій вигляд: `Ctrl+Shift+L` до `my-main`
   або `herdr-app do layout.switch --name my-main`.

## Що не переїжджає

- Відкриті spaces, вкладки й термінали: їх тримає herdr-core на кожному компі окремо.
- `Ctrl+Shift+N` відкриває `F:\Corsair_sources`: на іншому компі ця папка має існувати.
- Глобальні інструкції Claude (`~/.claude/CLAUDE.md`) лежать поза цією папкою.
