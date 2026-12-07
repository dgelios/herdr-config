---
title: Gaming Hub 0.3 / DM 0.7: перевірити баги FlashTap і VANGUARD PRO 96
project: olympus_mcp
column: doing
agent: t6c
created: 1796640223426
priority: high
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

Готуючи аксептанс-тести Gaming Hub (реліз iCUE Apps 0.7 + iCUE Gaming Hub 0.3), сесія QASE знайшла в коді три ймовірні баги. Вони не перевірені ні на пристрої, ні в Jira. Проаналізуй кожен і, якщо треба, заведи в Jira — коротко й зрозуміло людською мовою.

Джерела знахідок: чернетка `F:\Corsair_sources\QASE\docs\gaming-hub-acceptance-cases-draft.md`, розділ «Розбіжності та знахідки» (F-01, F-03, F-04). Детальний звіт по коду (тимчасовий, може зникнути після перезавантаження): `C:\Users\Gelios\AppData\Local\Temp\claude\s\960382713215\scratchpad\gh_code.md`.

### Баг 1 (F-01). FlashTap: Gaming Hub 0.3 і Device Manager 0.7 говорять різними форматами
- DM `61c9f267` (2026-12-02, OL-10709): HWP-функція `flash-tap` тепер приймає лише `{enabled, pairs:[{mode, indication_color, first_key, second_key}]}`. Дані, які не вдається розібрати, DM тихо відкидає (`writeFlashTap` → "failed to decode", клієнт помилки не отримує).
- Gaming Hub 0.3 (`gaminghub-ui origin/v0.3`, контракт із `gaminghub-ui-shared`, `corsair-icue-rpc/src/contracts/flash-tap.types.ts`, `internal/codecs/flash-tap/icue-flash-tap.codec.ts:64-83`) досі шле і читає стару форму з однією парою `{enabled, first_key, second_key, mode, indication_color}`.
- DM `667e2112` (2026-12-03, OL-10711) прибрав властивості `cue.game_mode_flash_tap_mode / _indication_color / _first_button / _second_button` (замість них команди `cue.get/set_game_mode_flash_tap_settings`); `257b99cd` прибрав `cue.flash_tap_mode / _first_button / _second_button`. Gaming Hub 0.3 далі пише ці властивості (`GamingHubUi/app/src/features/shared/game-mode/game-mode-flash-tap.hook.ts:171,237`) через `readOptionalFeature`, який ковтає `not-supported`.
- Очікуваний наслідок для користувача: FlashTap і FlashTap у Game Mode, налаштовані в Gaming Hub, не зберігаються на клавіатуру (GALLEON PRO 80 SD, VANGUARD PRO 96, VANGUARD 96…), а UI не показує помилки. Імовірний блокер релізу.

### Баг 3 (F-03). VANGUARD PRO 96 без Smart Tap, Tap Lock і Multi-Action
- Специфікація Supported Devices (сторінка 2298871896 v7, локальна копія в `F:\Corsair_sources\QASE\specs\`) позначає для VANGUARD PRO 96 Smart Tap, Tap Lock і Multi-Action як підтримувані; Gaming Hub 0.3 (`device.registry.ts`, pid 11022) теж їх показує.
- Маніфест `vanguard_pro_96` у `legacy-device-manifests origin/v0.7` цих функцій не має, тож DM 0.7 не віддає їх у `get_features`. Наслідок: у Gaming Hub ці сторінки є, але налаштування не працюватимуть (або сторінки зникнуть).

### Баг 4 (F-04). Advanced FlashTap (до 6 пар) не ввімкнений на жодному пристрої
- Вимога REQ-460 (сторінка Advanced FlashTap 2218491905 v10): VANGUARD PRO 60 / PRO 60 WIRELESS — до 6 пар FlashTap.
- API DM 0.7 багатопарний FlashTap уже підтримує, але жоден маніфест 0.7 не задає `FlashTap.MaxPairCount`, тож усі пристрої повертають `max_pair_count = 1`. VANGUARD PRO 60 у Gaming Hub 0.3 немає (лише гілка `feature/vox`) — з'ясуй, чи ця функція взагалі планувалась у 0.7, перш ніж називати це багом.

### Що зробити
1. Підтвердити або спростувати кожен баг за кодом релізних гілок: `device-manager origin/v0.7`, `legacy-device-manifests origin/v0.7`, `gaminghub-ui origin/v0.3` і той коміт `gaminghub-ui-shared`, який він використовує. У `F:\Corsair_sources\Olympus\` — лише `git fetch` і `git show`, без checkout/pull/reset.
2. Вимоги читати лише з локальної копії `F:\Corsair_sources\QASE\specs\` (оновлена 2026-12-07), не з Confluence.
3. Jira: знайти наявні тікети (OL, OG) про те саме, зокрема OL-10709 і OL-10711 (з них ці зміни), і чи заплановані багатопарний FlashTap та Smart Tap / Tap Lock / Multi-Action на VANGUARD PRO 96 у 0.7 чи пізніше (fixVersion, епіки). Якщо тікет уже є — не дублювати; короткий коментар лише тоді, коли маєш новий факт.
4. Наживо (за потреби): якщо Olympus запущений і потрібна клавіатура підключена — лише читання через olympus-bus (`get_features`, `get_feature_info("flash-tap")`, `get_profile_feature`). Будь-який запис на пристрій — тільки після згоди користувача.
5. Якщо баг підтверджено і тікета немає — завести баг у Jira за скілом `jira-bug-report` (проєкт і fixVersion — за тим, до якого релізу він належить). Текст короткий і зрозумілий людині: що зламано для користувача, як відтворити, що мало бути, посилання на сторінку специфікації. Коміти й шляхи до файлів — одним коротким блоком «Technical details» наприкінці, без дампів коду. Якщо баг не підтвердився — нічого не постити.
6. Звіт за правилами воркспейсу в `reports/gaming-hub-findings-2026-12-07/`; хід роботи й результат — у цьому файлі під «## Progress», ключі створених тікетів — у «### Result».

## Progress

### 2026-12-07 — хід роботи (t6c)
- [x] Fetch `device-manager`, `legacy-device-manifests`, `gaminghub-ui`, `gaminghub-ui-shared` (лише `git fetch`/`git show`); GH v0.3 використовує shared `d0c76d3`
- [x] F-01 за кодом: **підтверджено**. DM v0.7 `writeFlashTap` відкидає стару форму без помилки клієнту; `commit_profile` без змін — тихий no-op, тож GH 0.3 показує «збережено», але на клавіатуру нічого не пишеться; читання `{enabled, pairs}` кодек GH не розбирає. Game Mode FlashTap: 4 властивості прибрані → запис з GH падає (тост «update failed», відкат), читання дає порожні значення. Жодна гілка GH (v0.3, master, feature/vox) не має `pairs[]`/нових команд; MR у GitLab немає
- [x] Встановлений iCUE Apps 0.7.76 (BragiDeviceSupport.dll від 12-04) уже містить зміни DM (рядки 61c9f267 є, старих властивостей немає)
- [x] F-03: **підтверджено** розбіжність. Маніфест `vanguard_pro_96` (v0.7 і всі гілки) і навіть iCUE5 v5.55 не мають SmartTap/TapLock/MultiAction; GH 0.3 показує вкладки зі статичного реєстру; специфікація (v7 + картка пристрою) каже ✅
- [x] F-04: **не баг**. Advanced FlashTap у роботі для 0.7 (OL-10548, fixVersion 0.7); `MaxPairCount: 6` для VP60 WIRELESS — у відкритому MR legacy-device-manifests!141 (OL-10707). Новий факт: для VANGUARD PRO 60 (дротової) MaxPairCount не задано навіть у MR
- [x] Jira: дублікатів для F-01/F-03 немає (OL, OG). OG-67 «KB: Novation» — In Queue
- [x] Наживо (лише читання): клавіатур з FlashTap немає (лише сенсор MAKR 75, SCIMITAR, донгл); Gaming Hub не встановлений
- [x] Окрема задача для F-02 додана на дошку: `olympus-mcp--gaming-hub-0-3-pid-11012-pidpys-makr-75--1796640809191`
- [ ] Чернетки багів F-01, F-03 і коментар до OL-10707 — чекають згоди користувача
- [ ] Звіт `reports/gaming-hub-findings-2026-12-07/report.md`
- [x] Чернетки для Jira зібрано (`reports/gaming-hub-findings-2026-12-07/jira_drafts.md`). Користувач поки не погодив публікацію; на його прохання опис багів збережено на робочий стіл: [gaming-hub-0.3-bugs-2026-12-07.md](<C:/Users/Gelios/Desktop/gaming-hub-0.3-bugs-2026-12-07.md>)
