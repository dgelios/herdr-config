// Context menus: Herdr's items plus "Open beside" / "Move to its own tab" (see arrange.js).
// Opened as a popup with props { tab: "pane" | "tab" | "space" | "agent" | "global", target }.
// "agent" (the Agents list) has target { terminal, name }.
// ↑/↓ move, Enter runs, Esc closes. An item is [label, command, args];
// a command "worktree" opens the worktree dialog instead; "copy-link" copies a line that points
// another agent at the session (session-link.js).

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, props, closeOverlay, openOverlay, theme, keys, terminals, spaces, panes, exec, focused, agents, layout, setShared, notify } from "herdr";
import { openBeside, ownTabs, machineOf } from "./arrange.js";
import { sessionLink } from "./session-link.js";

// A move handed to the Agents list (my-agents runs it on its "job" command).
const JOB = "my-agents.job";

// The Agents list's block is in the layout and nothing above it is hidden.
function agentsListShown() {
  const walk = (node) => {
    if (!node || node.hidden) return false;
    if (node.content?.mod === "my-agents") return true;
    return (node.children ?? []).some(walk);
  };
  return walk(layout());
}

// The terminals in a tab, and whether one can come beside the tab on screen
// (it isn't in that tab, and it's on the same machine).
const termsIn = (tabId) => panes().filter((p) => p.tab === tabId && p.terminal).map((p) => p.terminal);
function canComeBeside(terminal, tabId) {
  const f = focused();
  if (!f?.tab || tabId === f.tab) return false;
  const shown = spaces().find((s) => s.id === f.space);
  return (shown?.machine ?? null) === machineOf(terminal);
}

// Where a space is now: its first terminal's live folder, else where it was made.
function place(s) {
  const tabs = new Set((s.tabs ?? []).map((c) => c.id));
  return panes().find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder;
}

// A space's checkout: "main" (a repo's own), "linked" (a worktree), or null.
async function checkout(folder, on) {
  const top = await exec("git", ["rev-parse", "--show-toplevel"], { cwd: folder, on });
  const common = await exec("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: folder, on });
  if (top.code !== 0 || common.code !== 0) return null;
  return common.stdout.trim() === `${top.stdout.trim()}/.git` ? "main" : "linked";
}

function items(p, git) {
  p = p ?? {};
  const tg = p.target ?? {};
  switch (p.tab) {
    case "pane": {
      // A kept sub-agent can go back under its parent, still running.
      const all = terminals();
      const term = all.find((t) => t.address === tg.terminal);
      const parent = term?.parent && all.find((t) => t.address === term.parent);
      // Once they go to the program, Shift+right-click still opens this menu.
      const toProgram = term?.labels?.["herdr.right-click"] === "program";
      // A terminal shown outside a tab (a layout terminal block, a window) has
      // no pane to split, zoom or close: its pane is the block's id.
      const inTab = panes().some((pane) => pane.pane === tg.pane);
      return [
        ...(inTab
          ? [
              ["Rename", "pane.rename", { pane: tg.pane }],
              ["Split right", "pane.split", { direction: "right", pane: tg.pane }],
              ["Split down", "pane.split", { direction: "down", pane: tg.pane }],
              ["Zoom", "pane.zoom", { pane: tg.pane }],
            ]
          : []),
        ...(inTab && term && termsIn(panes().find((pane) => pane.pane === tg.pane).tab).length > 1
          ? [["Move to its own tab", "own-tab", { terminals: [term.address] }]]
          : []),
        ...(term
          ? [
              toProgram
                ? ["Use Herdr right-click menu", "terminal.right_click", { terminal: term.address, to: "menu" }]
                : ["Send right-clicks to pane", "terminal.right_click", { terminal: term.address, to: "program" }],
            ]
          : []),
        ...(parent ? [[`Send back to ${parent.name || parent.address}`, "terminal.park", { terminal: term.address }]] : []),
        ...(term ? [["Copy session link", "copy-link", { terminal: term.address }]] : []),
        ...(inTab ? [["Close pane", "pane.close", { pane: tg.pane }]] : []),
      ];
    }
    case "tab": {
      const terms = termsIn(tg.id);
      return [
        ...(terms.length && canComeBeside(terms[0], tg.id) ? [["Open beside", "beside", { terminals: terms }]] : []),
        // Sessions side by side in this tab (the active one too): each back to a tab of its own.
        ...(terms.length > 1 ? [["Back to separate tabs", "own-tab", { terminals: terms.slice(1) }]] : []),
        ["Rename", "tab.rename", { id: tg.id }],
        ["New tab", "tab.new", { space: tg.space }],
        ["Close", "tab.close", { id: tg.id }],
      ];
    }
    case "agent": {
      const pane = panes().find((p) => p.terminal === tg.terminal);
      const agent = agents().find((a) => a.address === tg.terminal);
      return [
        ...(canComeBeside(tg.terminal, pane?.tab ?? null) ? [["Open beside", "beside", { terminals: [tg.terminal] }]] : []),
        ...(pane && termsIn(pane.tab).length > 1 ? [["Move to its own tab", "own-tab", { terminals: [tg.terminal] }]] : []),
        ...(agent ? [[agent.pinned ? "Unpin" : "Pin to the top", "terminal.pin", { terminal: tg.terminal, pinned: !agent.pinned }]] : []),
        ["Copy session link", "copy-link", { terminal: tg.terminal }],
        ["Close agent…", "agent-close", { terminal: tg.terminal, name: tg.name }],
      ];
    }
    case "space":
      return [
        ["Rename", "space.rename", { id: tg.id }],
        ...(git ? [["New worktree", "worktree", { space: tg.id, action: "new" }], ["Open worktree", "worktree", { space: tg.id, action: "open" }]] : []),
        ...(git === "linked" ? [["Remove worktree", "worktree", { space: tg.id, action: "remove" }]] : []),
        ["Close", "space.close", { id: tg.id }],
      ];
    default:
      return [
        ["New space", "space.new", {}],
        ["Keybinds", "app.help", {}],
        ["Theme: graphite", "app.theme", { name: "graphite" }],
        ["Theme: ink", "app.theme", { name: "ink" }],
        ["Theme: moss", "app.theme", { name: "moss" }],
        ["Theme: atom one dark", "app.theme", { name: "atom-one-dark" }],
      ];
  }
}

function menuIcon(command, args) {
  if (command === "beside") return "mods/my-menu/columns.svg";
  if (command === "own-tab") return "mods/my-menu/tabs.svg";
  if (command === "terminal.pin") return `mods/workspace-chrome/${args?.pinned ? "pin" : "pin-off"}.svg`;
  if (command === "agent-close") return "mods/workspace-chrome/x.svg";
  if (command === "copy-link") return "mods/my-menu/link.svg";
  const name = command.endsWith(".close") ? "x" : command.endsWith(".rename") ? "square-pen" : command.endsWith(".new") ? "plus" : command === "worktree" ? "git-branch" : command === "app.help" ? "terminal" : command === "app.theme" ? "settings" : command === "pane.split" ? (args?.direction === "down" ? "panel-bottom" : "panel-right") : command === "pane.zoom" ? "square" : "terminal";
  return `mods/workspace-chrome/${name}.svg`;
}

// The key bound to a command, for the hint on the right.
function shortcut(name, args) {
  // `pane.split:right` binds pane.split with { direction: "right" }.
  const value = args && Object.values(args)[0];
  const k = keys().find((b) => b.section === "global" && (b.action === name || b.action === `${name}:${value}`));
  return k ? k.keys : "";
}

export default class Menu extends View {
  init(_props, cx) {
    this.at = 0;
    this.git = null;
    this.handle = cx.focus_handle();
    this.handle.focus();
    const p = props();
    const space = p?.tab === "space" && spaces().find((s) => s.id === p.target?.id);
    const folder = space && place(space);
    if (folder)
      cx.spawn(async (cx) => {
        this.git = await checkout(folder, space.machine).catch(() => null);
        cx.notify();
      });
  }

  choose(i, cx) {
    const it = items(props(), this.git)[i];
    if (!it || this.busy) return;
    if (it[1] === "beside" || it[1] === "own-tab") {
      // The Agents list does the move once this menu has closed (no popup open while panes move).
      // With that list hidden, the move runs here and the menu closes when it's done
      // (closing it first would stop the move halfway).
      if (agentsListShown()) {
        setShared(JOB, { kind: it[1], terminals: it[2].terminals });
        closeOverlay(props()?.overlay);
        run("my-agents.job");
        return;
      }
      this.busy = true;
      const overlay = props()?.overlay;
      cx.spawn(async (cx) => {
        try { await (it[1] === "beside" ? openBeside(cx, it[2].terminals) : ownTabs(cx, it[2].terminals)); }
        finally { closeOverlay(overlay); }
      });
      return;
    }
    if (it[1] === "copy-link") {
      // Looking up the conversation takes a moment; the menu stays open meanwhile
      // (closing it would stop the lookup).
      this.busy = true;
      const overlay = props()?.overlay;
      cx.spawn(async (cx) => {
        let text = null;
        try { text = await sessionLink(it[2].terminal); } catch {}
        text = text || `Herdr session ${it[2].terminal}. While it runs: hc read ${it[2].terminal} --lines 200 shows its screen.`;
        cx.write_to_clipboard(text);
        notify({ title: "Session link copied", body: "Paste it to an agent in any space so it can look at this session.", level: "success", icon: "mods/my-menu/link.svg", timeout: 4000 });
        closeOverlay(overlay);
      });
      return;
    }
    closeOverlay(props()?.overlay);
    if (it[1] === "agent-close") {
      const { terminal, name } = it[2];
      openOverlay({
        mod: "confirm",
        kind: "dialog",
        width: 400,
        height: 180,
        props: {
          title: "Close agent?",
          detail: `${name || terminal} (${terminal}) will stop and its terminal will close. If it is the last terminal in its tab or space, that closes too.`,
          command: { name: "terminal.kill", args: { terminal } },
        },
      });
      return;
    }
    if (it[1] === "worktree") openOverlay({ mod: "worktree", kind: "dialog", ...(it[2].action === "open" ? { width: 560, height: 480 } : { width: 440, height: 260 }), props: it[2] });
    else run(it[1], it[2]);
  }

  render(cx) {
    const t = theme();
    const list = items(props(), this.git);
    // The terminal menu opens at a fixed 260 px: long lists get shorter rows so the last one fits.
    const rowH = list.length > 8 ? 26 : list.length > 7 ? 28 : 31;
    return v_flex()
      .id("menu")
      .track_focus(this.handle)
      .w_full()
      .min_h(0)
      .p(5)
      .bg(t.popover)
      .text_size(12.8)
      .on_key_down((e, cx) => {
        if (e.key === "down") this.at = (this.at + 1) % list.length;
        else if (e.key === "up") this.at = (this.at + list.length - 1) % list.length;
        else if (e.key === "enter") this.choose(this.at, cx);
        else if (e.key === "escape") closeOverlay(props().overlay);
        else return;
        cx.notify();
      })
      .children(
        list.map((it, i) =>
          v_flex()
            .when(i > 0 && (it[1].endsWith(".close") || it[1] === "agent-close" || it[1] === "app.help" || (it[1] === "app.theme" && list[i - 1][1] !== "app.theme")), el => el.child(div().mx(7).my(4).h(1).bg(t.border)))
            .child(h_flex()
            .id(`mi-${i}`)
            .h(rowH)
            .px(8)
            .gap(9)
            .rounded(7)
            .items_center()
            .justify_between()
            .text_color(t.foreground)
            .when(i === this.at, (el) => el.bg(t.selected))
            .hover((s) => s.bg(t.hover))
            .on_click((_e, cx) => this.choose(i, cx))
            .child(svg(menuIcon(it[1], it[2])).size(14).flex_none().text_color(t.muted))
            .child(div().flex_1().child(it[0]))
            .child(div().text_size(11).text_color(t.dim).child(shortcut(it[1], it[2])))),
        ),
      );
  }
}
