---
title: Olympus: --backup-cleanup деінсталятора iCUE Apps видаляє весь C:\ProgramData\Corsair
project: Corsair_sources
column: review
created: 1796729718475
priority: high
refine: ready
agent: t6t
started: 1796730735852
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

Перевірити на VM, чи деінсталяція iCUE Apps з прапорцем `--backup-cleanup` справді стирає весь `C:\ProgramData\Corsair` разом з даними iCUE 5. Якщо так — завести баг в OL з доказами, щоб розробники прибрали `ProgramData\Corsair` зі списку «бекапів» (так само, як це вже зроблено для опції «Delete Settings for All Users» в OL-7784).

## Кроки

1. **VM (ви).** Windows 11 зі знімком (snapshot), щоб відкотитися після тесту. Встановити iCUE 5 і один раз запустити його, щоб він створив свої дані в `C:\ProgramData\Corsair`. Потім встановити iCUE Apps. Записати версії обох білдів.
2. **Стан «до» (ви).** В адміністраторському PowerShell: `Get-ChildItem C:\ProgramData\Corsair -Recurse | Select-Object -Expand FullName > C:\before.txt` і маркер `New-Item C:\ProgramData\Corsair\_marker.txt`. Знайти папку iCUE Apps: значення `InstallLocation` у `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\<ключ iCUE Apps>`.
3. **Деінсталяція з прапорцем (ви).** В адміністраторському PowerShell: `& "<InstallLocation>\iCUE Apps Uninstaller.exe" --action uninstall --installdir "<InstallLocation>" --backup-cleanup`. `--installdir` обов'язковий: без нього прапорець ігнорується (див. Нотатки). Якщо з папки встановлення деінсталятор не стартує чи падає: скопіювати всю папку `<InstallLocation>` у `C:\Temp\iCUEAppsUninst` і запустити копію з тими самими параметрами.
4. **Перевірка (ви).** Подивитися `C:\ProgramData\Corsair` одразу після деінсталяції, через 1–2 хвилини (у Task Scheduler може з'явитися задача `iCUEAppsMainInstaller…`, яка дочищає папки) і після перезавантаження. Зберегти список у `C:\after.txt` тією ж командою, що в кроці 2. Запустити iCUE 5: чи стартує і чи збереглися налаштування.
5. **Докази (ви → я).** `before.txt`, `after.txt`, скріншот папки, логи деінсталятора (шукати рядки `Removing user backups...` і `Uninstaller data paths to cleanup:`). Якщо логи зникли разом із `ProgramData\Corsair`, це теж записати. Покласти файли в доступну мені папку або вставити в цю сесію.
6. **Контроль (ви, бажано).** Відкотити VM до знімка з кроку 1 і повторити крок 3 без `--backup-cleanup`. `C:\ProgramData\Corsair` має лишитися, і це покаже, що видаляє саме прапорець.
7. **Баг (я).** Якщо відтворилось: скілом `jira-bug-report` готую чернетку бага в OL (MI / iCUE Apps Uninstaller): кроки з кроку 3, Expected/Actual, місце в коді, зв'язки з OL-7784, ICUE5-60156, ICUE5-60783. Показую вам і створюю тільки після вашого «ок».
8. **Підсумок (я).** Записую результат і посилання на баг у `## Progress`. Якщо погодите, також вписую їх у рядки COEX-04 і RISK-24 чекліста ICUE5-60783.

## Як перевірити, що готово

- [ ] У Progress записано результат відтворення («відтворюється» / «не відтворюється»), версії iCUE 5 та iCUE Apps і що саме зникло з `C:\ProgramData\Corsair` (порівняння `before.txt` / `after.txt`).
- [ ] Якщо відтворюється: в OL є баг, у ньому точна команда з `--installdir … --backup-cleanup`, Expected/Actual, докази й зв'язки з OL-7784, ICUE5-60156, ICUE5-60783. Посилання на нього є в Progress.
- [ ] Якщо не відтворюється: у Progress записано, що перевіряли і чому не відтворилось. Баг не заведено.
- [ ] Якщо погоджено: рядки COEX-04 і RISK-24 у чеклісті містять результат і посилання на баг.

## Що потрібно від мене

- [ ] Хто проганяє VM? За замовчуванням ви вручну за кроками 1–6, а я аналізую результати й готую баг. Чи є VM, якою я можу керувати сам (Hyper-V / PowerShell Direct / RDP)? Якщо потрібні конкретні білди iCUE 5 та iCUE Apps, назвіть версії.
- [ ] Баг: рекомендую новий OL Development Sub-bug зі зв'язками на OL-7784, ICUE5-60156, ICUE5-60783. Чи краще перевідкрити OL-7784 (він про той самий файл, але про іншу опцію)?
- [ ] Чи вписувати результат і посилання на баг у рядки COEX-04 / RISK-24 чекліста ICUE5-60783 (Google Sheet)?

## Нотатки

- Знайдено 2026-12-08 під час аналізу ICUE5-60783 (DLL hijacking в інсталяторі iCUE 5). До цієї сторі задача не входить. Помилка того ж класу, що й ICUE5-60156 (iCUE 5) і OL-7784 (iCUE Apps, опція «Delete Settings for All Users»). Обидва ці тікети в статусі Done.
- Чекліст ICUE5-60783, рядки COEX-04 і RISK-24: https://docs.google.com/spreadsheets/d/1PeZeTNS2jbiQfGppsXaiC0s-rocsb5QuO6PaNHsvbJA/edit
- **Код** (репо Olympus `installers`, `F:\Corsair_sources\Olympus\installers`, коміт `3c35488`, `master`). Під час підготовки плану я перевірив усі місця, які раніше знайшов субагент:
  - `MainInstaller/src/bin/installer/src/Utils_win.cpp:632-644`: `getUninstallBackupDataPaths()` першим елементом додає `getCorsairProtectedDataPath()`, тобто весь `C:\ProgramData\Corsair` (рядки 598-601 → `getProgramDataCorsairFolder()`, 133-136). Решта списку — тільки `%APPDATA%\Corsair\iCUE Apps Backup` кожного користувача.
  - Папку видаляють два механізми. Перший: `deleteBackups()` (`Utils_win.cpp:560-570`) → `deletePathsContents()` (`:149-165`), тобто `SHFileOperationW(FO_DELETE, FOF_NO_UI)`, рекурсивно, без кошика. Викликається з `InstallerBackend.cpp:1324-1327` після успішної деінсталяції. Другий: `scheduleUninstallDataCleanup()` (`InstallerBackend.cpp:1218-1234`) ставить у планувальник рекурсивне видалення тих самих шляхів (`iCUEAppsMainInstaller…`, через 2 с або після перезавантаження).
  - OL-7784 (коміт `d50c4fb`, 2026-09-02) прибрав `ProgramData\Corsair` лише з `getUninstallCleanupDataPaths()`, а список для бекапів не змінив. В iCUE 5 (`icue/Application/src/bin/installer/src/Utils_win.cpp:458-469`) список бекапів містить тільки `%APPDATA%\Corsair\CUE Backup`. На macOS `getUninstallBackupDataPaths()` повертає порожній список, тож проблема стосується лише Windows.
  - **Як вмикається.** Лише прапорцем `--backup-cleanup` / `-b` (`InstallerCommandLineParser.cpp:71-72`) разом з `--action uninstall` **і** `--installdir` (або `installDir` у файлі `--quiet-params`). Без `--installdir` прапорець губиться (`InstallerBackend.cpp:977-997`). У звичайному режимі його перезаписує сторінка деінсталяції: `UninstallPageModel::next()` → `scheduleCleanup(..., false)`. У режимі `--quiet` його ніхто не читає.
  - Чекбокса в UI справді немає. `UninstallPage.qml` має тільки «Delete settings for all users», а властивість `deleteBackupsChecked` у моделі ні до чого не прив'язана. Стандартний `UninstallString` у реєстрі — `"…\iCUE Apps Uninstaller.exe" --action=uninstall`, без прапорця (`MainInstaller/src/pkg/installers/uninstaller.actions.json`). Звичайний користувач на цю помилку не натрапить. Ризик — для скриптів, адмінів і підтримки, які запускають деінсталятор з `-b`. Це варто вказати в багу при виборі пріоритету.
- **Припущення:** VM з Windows 11 зі знімком; останні доступні QA білди iCUE 5 та iCUE Apps; якщо не відтворюється, баг не заводимо, лише записуємо результат. Жодних змін у репо `installers` у межах цієї задачі не робимо.

## Progress

- План готовий: 8 кроків, 3 питання (2026-12-08). Перевірено код: `--backup-cleanup` діє лише разом з `--installdir`, чекбокса в UI немає, OL-7784 виправив тільки сусідній список.
- [x] Написано кроки відтворення для мануального тестувальника без знання програмування (2026-12-08, t6t). Ще раз звірено з кодом (`installers` `3c35488`). Деінсталятор читає прапорець лише разом з `--installdir` (`InstallerBackend.cpp:985-989`). Сам він теж запускається з копії й передає їй `--installdir` (`:1076-1090`). Шлях за замовчуванням: `C:\Program Files\Corsair\iCUE\iCUE Apps` (`Utils_win.cpp:333-339`, `Consts.h`). Назва файлу: `iCUE Apps Uninstaller.exe` (`Consts.h:52`).

### Кроки відтворення для мануального тестувальника

**Що потрібно:** окремий тестовий ПК з Windows 10 або 11 та обліковий запис адміністратора. **Тест видаляє дані Corsair на цьому ПК**, тож не запускайте його на робочому комп'ютері.

**Які білди:** лише ті, що вже випущені й доступні користувачам. iCUE 5 і iCUE Apps беріть з corsair.com або з останнього релізного білда, який дасть лід. Не використовуйте білди з виправленнями ICUE5-60783 (новий інсталятор iCUE 5) і будь-які dev- чи MR-білди. Мета тесту — підтвердити баг у поточній версії.

**Підготовка**
1. Встановіть поточний випущений iCUE 5 і запишіть версію. Запустіть його, дочекайтеся, поки він побачить пристрої, і закрийте.
2. Встановіть поточний випущений iCUE Apps і запишіть версію. Запустіть один раз і закрийте.
3. Увімкніть показ прихованих папок. Windows 11: Провідник → «Вигляд» → «Показати» → «Приховані елементи». Windows 10: Провідник → вкладка «Вигляд» → «Приховані елементи».
4. Відкрийте `C:\ProgramData\Corsair`. Там мають бути папки, наприклад `CUE5`, `iCUE`, `Logs`. Зробіть скріншот.
5. Створіть у `C:\ProgramData\Corsair` файл-позначку: правий клік → «Створити» → «Текстовий документ» → назва `marker.txt`. Якщо Windows попросить права адміністратора, натисніть «Продовжити».
6. Перевірте, що є файл `C:\Program Files\Corsair\iCUE\iCUE Apps\iCUE Apps Uninstaller.exe`. Якщо його там немає, спитайте ліда, куди встановлено iCUE Apps.

**Запуск деінсталятора з прапорцем**

7. Скопіюйте всю папку `C:\Program Files\Corsair\iCUE\iCUE Apps` у `C:\Temp` і перейменуйте копію на `iCUEAppsUninst`. Має вийти файл `C:\Temp\iCUEAppsUninst\iCUE Apps Uninstaller.exe`. Деінсталятор теж запускається з копії, тому це не змінює його поведінку.
8. «Пуск» → наберіть `cmd` → правий клік на «Командний рядок» → «Запуск від імені адміністратора».
9. Скопіюйте рядок нижче, вставте його у вікно та натисніть Enter:
   ```
   "C:\Temp\iCUEAppsUninst\iCUE Apps Uninstaller.exe" --action uninstall --installdir "C:\Program Files\Corsair\iCUE\iCUE Apps" --backup-cleanup
   ```
10. Дочекайтеся, поки деінсталятор закінчить. iCUE Apps має зникнути з «Параметри» → «Програми».

**Перевірка**

11. Одразу відкрийте `C:\ProgramData\Corsair` (натисніть F5) і зробіть скріншот.
12. Зачекайте 2 хвилини, натисніть F5 і зробіть скріншот.
13. Перезавантажте ПК, відкрийте папку знову і зробіть скріншот.
14. Запустіть iCUE 5. Перевірте, чи він запускається, чи бачить пристрої і чи збереглися налаштування (підсвітка, профілі).

**Очікуваний результат:** видаляється лише резервна копія iCUE Apps (`%APPDATA%\Corsair\iCUE Apps Backup`). Папка `C:\ProgramData\Corsair` разом з `marker.txt`, `CUE5` і `Logs` лишається на місці. iCUE 5 працює, як раніше.

**Фактичний результат, якщо баг є:** `C:\ProgramData\Corsair` зникає разом з `marker.txt`, `CUE5` і `Logs`. Запишіть, на якому кроці це сталося: 11, 12 чи 13.

**Контрольний прогін** (показує, що причина саме в прапорці)

15. Відновіть ПК: встановіть iCUE Apps знову. Якщо `C:\ProgramData\Corsair` зникла, перевстановіть iCUE 5 і запустіть його. Знову створіть `marker.txt`.
16. Повторіть кроки 7–13, але в кроці 9 приберіть `--backup-cleanup` у кінці рядка. Очікуваний результат: `C:\ProgramData\Corsair` і `marker.txt` на місці.

**Що віддати ліду**
- версії iCUE 5 та iCUE Apps;
- скріншоти з кроків 4, 11, 12, 13 і з контрольного прогону;
- логи, якщо збереглися: `C:\ProgramData\Corsair\iCUE\Logs` та `%LOCALAPPDATA%\Corsair\iCUE\Logs` (вставте шлях в адресний рядок Провідника). Якщо логи зникли разом з папкою, так і запишіть.

**Примітка:** звичайне видалення через «Параметри» → «Програми» цей прапорець не використовує. Помилка проявляється лише з командою з кроку 9, тобто коли iCUE Apps видаляють скрипти, ІТ-адміністратори чи підтримка.

- [x] Уточнено: перевірка йде на вже випущеному коді, не на коді після змін (2026-12-08, t6t). Помилка є в усіх релізних гілках `installers`: `origin/v0.5`, `v0.6`, `v0.7` і `master`. Вона з'явилася 2026-01-13 разом з комітом `609d790` (код Main Installer скопійовано з репозиторію iCUE). В усіх цих гілках однакові умова з `--installdir` (`InstallerBackend.cpp:982-989`), шлях і назва деінсталятора, тож кроки підходять для будь-якого випущеного iCUE Apps 0.5–0.7. У кроки додано вимогу брати тільки випущені білди.

### Result
Написано 16 кроків відтворення для мануального тестувальника (Провідник плюс одна команда, яку достатньо скопіювати й вставити), з очікуваним і фактичним результатом та контрольним прогоном. Кроки — розділ «Кроки відтворення для мануального тестувальника» вище. Саме відтворення ще не виконано.
