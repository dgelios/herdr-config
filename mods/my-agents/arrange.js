// Copy of mods/my-menu/arrange.js (a mod can't import from another mod's folder): keep both the same.
// Moving running terminals between tabs without restarting them: "open beside" and back.
// Used by my-menu (context menus) and my-agents (the sidebar's side-by-side button).
//
// A move is terminal.park (the pane goes, the program keeps running) then terminal.keep
// (a new pane: right/down of the focused pane, or a tab of its own in the shown space).
// Commands from a mod apply a moment later and park is async in core, so every step
// waits for panes() to show it; firing park and keep in one go leaves it without a pane.

import { panes, run, spaces, focused, shared, setShared } from "herdr";

// Names of tabs that closed when their only terminal moved beside another one, by terminal,
// so the terminal gets its name back when it returns to a tab of its own.
const TAB_NAMES = "arrange.tab-names";

// Waits (up to 3 s) until ok() is true.
export async function waitFor(cx, ok) {
  for (let i = 0; i < 60; i++) {
    if (ok()) return true;
    await cx.sleep(50);
  }
  return Boolean(ok());
}

// The machine a terminal address lives on ("vps/t7" → "vps"), null for this computer.
export const machineOf = (address) => (address?.includes("/") ? address.split("/")[0] : null);

// The space a tab belongs to.
export const spaceOfTab = (tabId) => spaces().find((s) => s.tabs.some((t) => t.id === tabId)) ?? null;

const tabInfo = (tabId) => spaces().flatMap((s) => s.tabs).find((t) => t.id === tabId) ?? null;

// Before a terminal leaves a tab it alone fills (that tab closes): keep the name someone gave it.
function rememberTabName(terminal, tabId) {
  const tab = tabInfo(tabId);
  if (!tab?.named || panes().some((p) => p.tab === tabId && p.terminal && p.terminal !== terminal)) return;
  setShared(TAB_NAMES, { ...(shared(TAB_NAMES) ?? {}), [terminal]: tab.name });
}

// A terminal back in a tab of its own: the name it had, else Herdr's own (its number).
// terminal.keep names such a tab after the terminal's address ("t2g"), which tells nobody anything.
function nameOwnTab(terminal, paneId) {
  const tabId = panes().find((p) => p.pane === paneId)?.tab;
  const tab = tabId ? tabInfo(tabId) : null;
  if (!tab) return;
  const names = shared(TAB_NAMES) ?? {};
  const saved = names[terminal];
  if (saved) {
    run("tab.rename", { id: tabId, name: saved });
    const { [terminal]: _gone, ...rest } = names;
    setShared(TAB_NAMES, rest);
  } else if (tab.named && tab.name === terminal.split("/").pop()) {
    run("tab.rename", { id: tabId, name: "" });
  }
}

// The pane to put things beside in a space: in its shown tab, the focused terminal,
// else its last terminal, else any pane there.
export function anchorPane(spaceId, all = panes()) {
  const sp = spaces().find((s) => s.id === spaceId);
  const tab = sp?.tabs.find((x) => x.active) ?? sp?.tabs[0];
  if (!tab) return null;
  const here = all.filter((p) => p.tab === tab.id);
  const terms = here.filter((p) => p.terminal);
  return (terms.find((p) => p.focused) ?? terms.at(-1) ?? here[0])?.pane ?? null;
}

// The tab on screen and the pane to put things beside in it.
export function shownTarget() {
  const f = focused();
  if (!f?.tab) return null;
  const all = panes();
  const pane = f.pane && all.some((p) => p.pane === f.pane && p.tab === f.tab) ? f.pane : anchorPane(f.space, all);
  return pane ? { space: f.space, tab: f.tab, pane } : null;
}

// Gives a terminal a new pane: "right"/"down" of `beside`, or "tab". Parks it first if it has
// a pane. Resolves with the new pane id, or null (then it's never left without a pane).
export async function moveTerminal(cx, terminal, place, beside, isNew = () => true) {
  const fromPane = panes().find((p) => p.terminal === terminal);
  const from = fromPane?.pane ?? null;
  if (from) {
    if (place !== "tab") rememberTabName(terminal, fromPane.tab);
    run("terminal.park", { terminal });
    if (!(await waitFor(cx, () => !panes().some((p) => p.terminal === terminal)))) return null;
  }
  if (beside) {
    run("pane.focus", { pane: beside });
    await waitFor(cx, () => panes().find((p) => p.pane === beside)?.focused);
  }
  run("terminal.keep", { terminal, place });
  const found = () => panes().find((p) => p.terminal === terminal && p.pane !== from && isNew(p))?.pane ?? null;
  if (await waitFor(cx, found)) {
    const pane = found();
    if (place === "tab") {
      // The new tab shows up a moment after its pane: name it once it's there.
      await waitFor(cx, () => tabInfo(panes().find((p) => p.pane === pane)?.tab));
      nameOwnTab(terminal, pane);
    }
    return pane;
  }
  if (from && !panes().some((p) => p.terminal === terminal)) {
    run("terminal.keep", { terminal, place: "tab" });
    const back = () => panes().find((p) => p.terminal === terminal)?.pane ?? null;
    if (await waitFor(cx, back)) {
      await waitFor(cx, () => tabInfo(panes().find((p) => p.pane === back())?.tab));
      nameOwnTab(terminal, back());
    }
  }
  return null;
}

// Puts terminals into tab `tabId` beside `anchor`: each one splits the biggest tile along its
// longer side, so 2 make a row, 3 one + two stacked, 4 a grid.
export async function bringBeside(cx, terminals, tabId, anchor) {
  const tiles = [{ pane: anchor, w: 1.6, h: 1 }];
  for (const terminal of terminals) {
    const big = tiles.reduce((m, x) => (x.w * x.h > m.w * m.h ? x : m));
    const wide = big.w >= big.h;
    const added = await moveTerminal(cx, terminal, wide ? "right" : "down", big.pane, (p) => p.tab === tabId);
    if (!added) return false;
    if (wide) big.w /= 2; else big.h /= 2;
    tiles.push({ pane: added, w: big.w, h: big.h });
  }
  return true;
}

// "Open beside": terminals from another tab (or sub-agents without a pane) into the tab on screen.
export async function openBeside(cx, terminals) {
  const target = shownTarget();
  if (!target) return false;
  return bringBeside(cx, terminals.filter((t) => panes().find((p) => p.terminal === t)?.tab !== target.tab), target.tab, target.pane);
}

// Each terminal gets a tab of its own, in its own space.
export async function ownTabs(cx, terminals) {
  for (const terminal of terminals) {
    const pane = panes().find((p) => p.terminal === terminal);
    if (!pane) continue;
    const sp = spaceOfTab(pane.tab);
    if (sp && focused()?.space !== sp.id) {
      run("space.select", { id: sp.id });
      if (!(await waitFor(cx, () => focused()?.space === sp.id))) return false;
    }
    if (!(await moveTerminal(cx, terminal, "tab", null, (p) => p.tab !== pane.tab))) return false;
  }
  return true;
}
