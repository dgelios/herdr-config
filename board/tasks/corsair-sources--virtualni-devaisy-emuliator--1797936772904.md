---
title: Віртуальні девайси (емулятор за device-manifests)
project: Corsair_sources
column: todo
created: 1797936772904
priority: high
refine: ready
planner: t8q
started: 1797936856235
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

## Мета

Дізнатися на практиці, що QA може тестувати без фізичних клавіатур і мишей за допомогою емулятора, який уже є в Device Manager. За результатами вирішити, чи потрібно щось дороблювати. Власний емулятор «з нуля» я не раджу: його основна частина вже зроблена.

## Що я з'ясував

- **Куди підключити фейковий девайс: місце є, і ним уже користуються.** У Device Manager є плагін «емульовані девайси» і програма з вікном Device Emulator (червень 2026, епік [OL-2739](https://corsairrnd.atlassian.net/browse/OL-2739), закритий). Плагін читає маніфести встановлених моделей і створює девайс зі стандартними значеннями властивостей: [EmulatedDeviceSupport.cpp](<F:/Corsair_sources/Olympus/device-manager/DeviceManager/src/lib/emulated_device_support/EmulatedDeviceSupport.cpp>), [DeviceInfoProvider.cpp](<F:/Corsair_sources/Olympus/device-manager/DeviceManager/src/lib/emulated_device_support/DeviceInfoProvider.cpp>).
- **Маніфести беруться не з `device-manifests`.** Device Manager використовує `legacy-device-manifests` (396 маніфестів, зміни в грудні 2026). У `device-manifests` їх 19, останній коміт був у березні 2026. Моделі ставляться пакетами `dev-…`, у локальному репозиторії їх 377.
- **Чого цей емулятор не вміє (з коду й тікетів):**
  - апаратні профілі: запит завжди повертає «не підтримується» ([EmulatedBusDevice.cpp](<F:/Corsair_sources/Olympus/device-manager/DeviceManager/src/lib/emulated_device_support/EmulatedBusDevice.cpp>), [OL-6757](https://corsairrnd.atlassian.net/browse/OL-6757), Backlog);
  - прошивка, спарювання, скидання: команда відповідає «успішно», але нічого не робить;
  - віджети на емульованому XENEON EDGE не додаються ([OL-6764](https://corsairrnd.atlassian.net/browse/OL-6764), Backlog);
  - додавання й видалення девайса спрацьовують, але відповідають помилкою `NotImplemented` ([OL-10857](https://corsairrnd.atlassian.net/browse/OL-10857), Backlog);
  - справжній обмін командами з девайсом (протокол Bragi) не перевіряється взагалі: емулятор його обходить.
- **Натискання клавіш і поворот диска** можна імітувати окремим сервісом `devmgr/Injection`. За кодом він працює і для емульованих девайсів, на цьому ПК він увімкнений.
- **Нижчий рівень, підробка самого USB/HID-обміну: місце в коді є, але лише через зміну продукту.** Це спільний для кількох плагінів модуль [hidenumerator](<F:/Corsair_sources/Olympus/device-manager/DeviceManager/src/lib/hidenumerator/HidEnumeratorFactory.cpp>); вимикача «підстав фейк» у ньому немає. Aleksey Alekseev зробив там чернетку для екранів (не для клавіатур і мишей): [MR !642](https://gitlab.com/corsair-gaming/software/olympus/device-manager/-/merge_requests/642), вересень 2026. Вона працювала, але MR закрито. Ivan Vizir заперечив: треба було б відтворити майже всю прошивку, спершу потрібен спільний транспортний шар, і витрачати на це час раніше вже не погодили.
- **Що вже має QA:** [інструкція у вікі](https://corsairrnd.atlassian.net/wiki/spaces/WIKI/pages/2176155669/Emulate+devices), автотести [test_emulated_device_manager.py](<F:/Corsair_sources/olympus_qa/olympus-auto-testing/tests/BE/device_manager/test_emulated_device_manager.py>), кроки M1–M2 для агентів у [emulation.md](<F:/Corsair_sources/olympus_mcp/skills/olympus-bus-workflows/references/emulation.md>) (додавання й видалення там позначені як неперевірені).
- **Стан цього ПК:** iCUE Apps запущено, Device Manager 0.7.79. Плагін емуляції не встановлено, тому список моделей зараз повертає `NotImplemented`. Пакети `emulated-device-support` і `device-emulator-devel` тієї ж версії 0.7.79 лежать у `F:\Corsair_sources\olympus_repo\packages`.
- **Не перевірено:** як емульовані клавіатура й миша поводяться у Gaming Hub, Murals, Widgets і Monitoring. Для цього треба встановити пакети, а під час підготовки я нічого не змінюю.

## Кроки

1. Записати початковий стан ПК: версії, встановлені пакети, список девайсів. Це потрібно, щоб потім усе повернути.
2. Встановити `emulated-device-support` і `device-emulator-devel` версії 0.7.79 та перезапустити iCUE Apps. Перевірити, що список моделей більше не порожній.
3. Додати одну клавіатуру (MAKR 75) й одну мишу (SCIMITAR ELITE RGB WIRELESS). Їхні пакети на цьому ПК уже є.
4. Пройти однакову перевірку для обох у Hub, Gaming Hub, Murals, Widgets і Monitoring:
   - чи девайс видно, з правильною назвою й картинкою;
   - чи змінюються налаштування (яскравість, DPI, частота опитування) і чи бачать це програми;
   - чи доходять імітовані натискання клавіш;
   - що відбувається після видалення девайса й перезапуску iCUE Apps.
5. Скласти звіт `F:\Corsair_sources\olympus_mcp\reports\device-emulator-pilot-<дата>\report.md` з таблицею «що перевіряли → працює / частково / ні → доказ». Окремо написати, для яких тестів вистачить емулятора, а для яких потрібен справжній девайс.
6. Оновити `emulation.md` (M1–M2) перевіреними кроками й обмеженнями, щоб агенти могли додавати й прибирати емульований девайс за назвою моделі. Новий скрипт не пишу: виклики для цього вже є в MCP і в автотестах.
7. Підготувати висновок «чи робити більше»: які прогалини справді заважають QA, які з наявних тікетів варто підняти, чи є сенс повертатися до підробки HID-обміну. Чернетку тексту для розробників (сторі [OL-9117](https://corsairrnd.atlassian.net/browse/OL-9117) «Improvements for Emulated devices») показати вам. У Jira без вашого дозволу нічого не пишу.
8. Прибрати емульовані девайси й повернути ПК у початковий стан (або залишити пакети, див. питання 2).

## Як перевірити, що готово

- [ ] У звіті є таблиця для клавіатури й миші по всіх п'яти програмах, і кожен рядок має доказ (відповідь шини або скриншот).
- [ ] У звіті є два списки: «можна тестувати на емуляторі» і «потрібен справжній девайс».
- [ ] За оновленим `emulation.md` можна попросити агента «додай емульовану MAKR 75», і вона з'явиться в iCUE Apps з позначкою «(emulated)», а після «прибери» зникне.
- [ ] Є однозначний висновок, чи робити щось далі, з переліком тікетів і чернеткою тексту для OL-9117.
- [ ] Після завершення в iCUE Apps немає емульованих девайсів, а встановлені пакети відповідають вашій відповіді на питання 2.
- [ ] Код `device-manager` і `device-manifests` не змінено.

## Що потрібно від мене

- [ ] Що ви найбільше хочете тестувати без девайсів? Від цього залежить обсяг. Припущення: інтерфейс і поведінку програм на різних моделях, для цього план вище підходить. Якщо головне — апаратні профілі, призначення клавіш у пам'яті девайса чи прошивка, наявний емулятор не допоможе. Тоді пілот варто скоротити й одразу готувати запит до розробників (OL-6757 або HID-рівень).
- [ ] Чи можна встановити два пакети емуляції на цей ПК і перезапустити iCUE Apps? Якщо так, залишити їх потім чи видалити? Припущення: так, на цьому ПК, і потім залишити. Інший варіант — тестова машина, тоді скажіть яка.

## Нотатки

Оригінальний текст задачі:

> Емулятор, який за `Olympus/device-manifests` прикидається клавіатурою чи мишею для `Olympus/device-manager`, щоб тестувати без фізичних девайсів.
>
> Спершу з'ясувати, чи є куди підключити фейковий транспорт (у коді `device-manager`), і лише потім вирішувати, чи робити та в якому обсязі.

Варіанти, які я порівняв:

| Варіант | Що дає | Зміни в продукті | Обсяг | Порада |
|---|---|---|---|---|
| Наявний емулятор (плагін) | девайс у програмах, властивості, імітація клавіш | не потрібні | малий | **почати з нього** |
| Доробити плагін (профілі, віджети) | більше сценаріїв програм | так, роблять розробники | середній | після пілота, за прогалинами |
| Фейковий HID усередині Device Manager | перевірка справжнього обміну командами | так, підхід уже відхилили в MR !642 | великий | лише за згодою розробників |
| Фейковий USB-девайс ззовні: плата з Linux у режимі USB-девайса або [USB/IP](https://github.com/vadimgrn/usbip-win2) | те саме, але без змін у продукті | не потрібні | великий: треба самим відтворити відповіді прошивки | запасний шлях |

- Плата з Linux може назватися будь-яким VID/PID і обмінюватися даними з ПК в обидва боки ([документація ядра](https://docs.kernel.org/usb/gadget_configfs.html), [HID](https://www.kernel.org/doc/html/latest/usb/gadget_hid.html)). З Device Manager це ніхто не пробував.
- Віртуальний HID-драйвер Corsair, який уже встановлено з iCUE, ймовірно, не підійде. Наш код уміє лише надсилати через нього натискання; способу задати модель чи отримати команди від Device Manager я в ньому не знайшов.
- Якщо колись дійде до підробки протоколу, стануть у пригоді опис Bragi на TypeScript (`Olympus/gaminghub-ui-shared/corsair-bragi`) і демо-девайс старого iCUE (`icue/Application/src/mod/devices/demodevice`).
- Для PinProtect розробники вже мають окрему тестову команду: [cue.set_test_data](https://corsairrnd.atlassian.net/wiki/spaces/ODD/pages/2298216692/cue.set_test_data+command+for+Internal+QA+Testing).
- Дрібниця в автотестах: `emulate_device` у `lib/tools.py` ставить пакет `device-emulator`, а він зветься `device-emulator-devel`. Викликів цієї функції я не знайшов, тож зараз це нічому не шкодить.
- Пов'язана задача на дошці: «Подумати як ще можна покращити Olympus MCP» (там емуляція згадана як обмеження середовища).

## Progress

- План готовий: вивчив код емулятора й HID-транспорту, MR !642, 9 тікетів, 2 сторінки вікі та автотести; 8 кроків, 2 питання
