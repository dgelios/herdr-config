---
title: Gaming Hub 0.3: pid 11012 підписаний як VANGUARD 96 WIRELESS (це MAKR 75)
project: olympus_mcp
column: todo
created: 1796640809191
---
Знахідка F-02 з чернетки `F:\Corsair_sources\QASE\docs\gaming-hub-acceptance-cases-draft.md` (розділ «Розбіжності та знахідки»), поза межами задачі про FlashTap / VANGUARD PRO 96.

- `gaminghub-ui origin/v0.3`, `GamingHubUi/app/src/context/device/device.registry.ts`: модель Numark з productId 11012 має label «VANGUARD 96 WIRELESS».
- Наживо 2026-12-07 (iCUE Apps 0.7.76) Device Manager повертає pid 11012 як `sw_model_name: "MAKR 75"` (об'єкт сенсора батареї MAKR 75). За маніфестами справжній VANGUARD 96 WIRELESS — pid 11023.
- Також у чернетці: pid 11008 «CLIPPER PRO MINI 60» — це донгл SLIPSTREAM V2; маніфесту Clipper у v0.7 немає.
- Імовірний наслідок: Gaming Hub 0.3 показує MAKR 75 як VANGUARD 96 WIRELESS і не відкривається для справжнього VANGUARD 96 WIRELESS. Перевірити на UI з Gaming Hub 0.3 і, якщо підтвердиться, завести баг в OG.

Знайдено під час задачі «Gaming Hub 0.3 / DM 0.7: перевірити баги FlashTap і VANGUARD PRO 96» (olympus-mcp--gaming-hub-0-3-pereviryty-bahy-flashtap--1796640223426). Докази: `F:\Corsair_sources\olympus_mcp\reports\gaming-hub-findings-2026-12-07\mcp_evidence.json`.

## Progress
