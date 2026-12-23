// Agents in grouped or priority views; parents take their most urgent sub-agent's place.

import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, terminals, panes, focused, spaces, run, theme, shared, setShared, setAgentOrder, openOverlay, closeOverlay, props, window, layout, knownAgents, home, hc } from "herdr";
// Moving terminals between tabs (park, then keep): shared with the context menus.
import { waitFor, anchorPane, bringBeside, moveTerminal, openBeside, ownTabs } from "./arrange.js";
import { nextCommand } from "herdr";
// A move handed over by the context menus (my-menu).
const JOB = "my-agents.job";

// Alt+Backspace (keys.json → "my-agents.clear-line"): clears the focused terminal's input line.
// The keys go through herdr-core (`hc keys`), which sends them by key name, so a Ukrainian or
// Russian layout can't turn Ctrl+U into a letter the way keys.json's `send:` text does.
// One sequence for every program (which program runs isn't always known yet):
// End + Ctrl+U clears the line in Claude Code (and bash, readline); PowerShell ignores Ctrl+U,
// and its Ctrl+End + Ctrl+Home delete after and before the cursor; Claude Code ignores those two.
// Tested with Claude Code and PowerShell. Codex has no clear-line key: nothing happens there.
async function clearLine() {
  const terminal = focused()?.terminal;
  if (!terminal) return;
  await hc(["keys", terminal, "end", "ctrl+u", "ctrl+end", "ctrl+home"]).catch(() => {});
}

// The agents each machine reported last, shared with the shipped + menu (`new-menu`).
const KNOWN = "new-menu.agents";
// Where "New here" opens a session: "tab" or "split" (beside the one in that folder).
const PLACE = "my-agents.newPlace";


// Terminals whose agent has quit while the shell around it stayed open (agents start as
// `pwsh -NoExit -Command "& 'claude' …"`): the shell itself is in front again. Same check as
// quitAddresses() in mods/board/main.js; keep both the same.
const SHELLS = new Set(["pwsh", "powershell", "cmd", "bash", "zsh", "fish", "sh", "dash", "ksh", "tcsh", "csh", "nu", "elvish", "xonsh"]);
function quitAddresses(all = terminals()) {
  const out = new Set();
  for (const x of all) {
    const fg = x.foreground;
    if (x.state !== "live" || !fg || fg.pid == null || fg.pid !== x.pid) continue;
    if (SHELLS.has(String(fg.name ?? "").toLowerCase().replace(/\.exe$/, ""))) out.add(x.address);
  }
  return out;
}

// The panes of a space's agents that still run, in tab order. Plain shells and shells left
// after an agent quit are not sessions: the side-by-side button leaves them where they are.
function agentPanes(sp, all = panes()) {
  const quit = quitAddresses();
  const mine = new Set(agents().filter((a) => a.space === sp.id && !quit.has(a.address)).map((a) => a.address));
  const ids = new Set(sp.tabs.map((tab) => tab.id));
  return all.filter((p) => p.terminal && mine.has(p.terminal) && ids.has(p.tab));
}

// The folder a space's header name stands for. sp.folder is only where the space was made;
// the name follows its first terminal's live folder (or the repo root above it). A name no
// path holds ("~", or a typed one) gets the first live folder.
function spaceFolder(sp, all = panes()) {
  const live = sp.tabs.flatMap((tab) => all.filter((p) => p.tab === tab.id && p.cwd).map((p) => p.cwd));
  const name = String(sp.name ?? "").toLowerCase();
  for (const folder of [...live, sp.folder]) {
    let path = String(folder ?? "").replace(/[\\/]+$/, "");
    while (path) {
      const cut = Math.max(path.lastIndexOf("/"), path.lastIndexOf("\\"));
      if (path.slice(cut + 1).toLowerCase() === name) return path;
      path = path.slice(0, Math.max(cut, 0)).replace(/[\\/]+$/, "");
    }
  }
  return live[0] || sp.folder;
}

// A folder for people: the home folder as ~.
function shortFolder(folder, machine) {
  if (!folder) return "~";
  const h = machine ? null : home();
  if (h && folder.toLowerCase().startsWith(h.toLowerCase())) return "~" + folder.slice(h.length);
  return folder;
}

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// To the rail (on macOS wide enough for the traffic lights), or back to the width it had.
function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

// Drops what an agent puts before its title: a status glyph or spinner and the separator
// after it ("✦  Working", "⠋ - Thinking"), and Codex's blinking "[ ! ] " / "[ . ] " mark.
// Stops at an opening bracket or quote, so a title that starts with one ("[web] login") keeps it,
// and at an emoji ("🔴 login", "❤️ deploy"), except for known status marks.
const clean = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[✋⏳]\uFE0F?(?=\s)|(?!(?:\p{Emoji}\uFE0F|[#*]\u20E3))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "").trim();

function leadPanes(all) {
  const leads = new Map();
  for (const p of all) {
    if (!p.terminal) continue;
    const current = leads.get(p.tab);
    // First agent, else first focused terminal, else first terminal in the tab.
    if (!current || (!current.program?.agent && (p.program?.agent || (!current.focused && p.focused)))) leads.set(p.tab, p);
  }
  return leads;
}

function title(tab, l) {
  const prog = l?.program?.name;
  const live = clean(l?.title);
  // clean() would strip a path's leading ~ or /: test the title with only its status glyph gone.
  const path = /^[~/]|^[A-Za-z]:\\/.test((l?.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling = live && live !== (l?.terminal ?? l?.address) && live !== prog && !path && !live.includes("@") && live.toLowerCase() !== l?.program?.key;
  return (tab.name === prog || !tab.named) && telling ? live : tab.name;
}
const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
// A sub-agent without a pane isn't in agents(): its raw word, error counting as
// blocked. It's never done: it reports to its parent, and the parent's done is the news.
// A kept sub-agent (one with a pane) is in agents() too: it keeps its own status, done included.
const kidStatus = (k, listed) => {
  if (listed.has(k.address)) return listed.get(k.address);
  const s = k.status;
  return s === "error" ? "blocked" : s === "done" ? "idle" : s;
};
// Grouped by space comes first, so it's the default: this panel stands in for the Spaces list.
const SORTS = [
  { id: "grouped", label: "Grouped by space", icon: "layers" },
  { id: "priority", label: "Priority", icon: "clock" },
];
const sortOf = () => SORTS.find((s) => s.id === shared("agents.sort")) ?? SORTS[0];
const SECTION = { 4: "Needs you", 3: "Done", 2: "Working", 1: "Idle" };
const SECTION_STATUS = { 4: "blocked", 3: "done", 2: "working" };

function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

// The agent's icon from the app's program table: a one-color glyph or a picture.
function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

export default class Agents extends View {
  init(_props, cx) {
    if (props()?.sortMenu) return;
    if (props()?.newMenu) return this.initNewMenu(cx);
    this.folded = new Set();
    // Each agent's last state and when it changed (ms), kept across restarts.
    try { this.changed = JSON.parse(localStorage.getItem("changed") ?? "{}"); } catch { this.changed = {}; }
    if (!this.changed || typeof this.changed !== "object" || Array.isArray(this.changed)) this.changed = {};
    try { this.pendingPins = JSON.parse(localStorage.getItem("pins") ?? "[]"); } catch { this.pendingPins = []; }
    if (!Array.isArray(this.pendingPins)) this.pendingPins = [];
    if (!this.pendingPins.length) localStorage.removeItem("pins");
    this.migratingPins = new Set();
    cx.timer.every(30000, (cx) => cx.notify());
    // Moves asked for in a context menu (my-menu): it puts { kind, terminals } in shared
    // JOB, closes, then sends "my-agents.job", so no popup is open while panes move.
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        if (c === "job") await this.runJob(cx);
        if (c === "clear-line") await clearLine();      }
    });
  }

  async runJob(cx) {
    const job = shared(JOB);
    if (!job || this.moving) return;
    setShared(JOB, null);
    this.moving = true;
    try {
      await cx.sleep(100); // the menu that asked is closing
      if (job.kind === "beside") await openBeside(cx, job.terminals ?? []);
      else if (job.kind === "own-tab") await ownTabs(cx, job.terminals ?? []);
    } finally {
      this.moving = false;
      cx.notify();
    }
  }

  // Stamps agents whose state changed. Done and idle count as one: looking at a
  // finished agent turns done into idle, and looking isn't the agent doing anything.
  track(list, now) {
    let dirty = false;
    for (const a of list) {
      const s = a.status === "done" ? "idle" : a.status;
      if (this.changed[a.address]?.s === s) continue;
      this.changed[a.address] = { s, at: now };
      dirty = true;
    }
    if (!dirty) return;
    // Gone and old: the list alone is empty right after a start.
    const listed = new Set(list.map((a) => a.address));
    for (const [k, c] of Object.entries(this.changed)) if (!listed.has(k) && now - c.at > 30 * 86400000) delete this.changed[k];
    localStorage.setItem("changed", JSON.stringify(this.changed));
  }

  // Keep offline pins until their terminal returns, and keep each pending until
  // core echoes the label so a failed write doesn't erase the old pin.
  migratePins(all) {
    const listed = new Map(all.filter((t) => t.state === "live").map((t) => [t.address, t]));
    const pending = this.pendingPins.filter((address) => {
      const terminal = listed.get(address);
      if (!terminal) return true;
      if (terminal.labels?.["herdr.pinned"]) return false;
      if (!this.migratingPins.has(address)) {
        this.migratingPins.add(address);
        run("terminal.pin", { terminal: address, pinned: true });
      }
      return true;
    });
    if (pending.length === this.pendingPins.length) return;
    this.pendingPins = pending;
    if (pending.length) localStorage.setItem("pins", JSON.stringify(pending));
    else localStorage.removeItem("pins");
  }

  since(a) {
    return this.changed[a.address]?.at ?? 0;
  }

  rank(a) {
    return RANK[a.status] ?? 0;
  }

  sortMenu(t) {
    const on = sortOf().id;
    return v_flex()
      .w_full()
      .p(5)
      .bg(t.popover)
      .text_size(12.8)
      .child(div().px(8).pt(4).pb(6).text_size(11).text_color(t.dim).child("Sort agents"))
      .children(SORTS.map((s) => h_flex()
        .id(`sort-${s.id}`)
        .h(31)
        .px(8)
        .gap(9)
        .rounded(7)
        .items_center()
        .text_color(t.foreground)
        .hover((el) => el.bg(t.hover))
        .on_click(() => {
          setShared("agents.sort", s.id);
          closeOverlay(props().overlay);
        })
        .child(svg(`mods/workspace-chrome/${s.icon}.svg`).size(14).flex_none().text_color(t.muted))
        .child(div().flex_1().child(s.label))
        .when(s.id === on, (el) => el.child(svg("mods/workspace-chrome/check.svg").size(14).flex_none().text_color(t.foreground)))));
  }

  // "New here" popup: what to start in a space's or an agent's folder.
  initNewMenu(cx) {
    const where = props().newMenu.machine ?? "";
    this.choices = shared(KNOWN)?.[where] ?? [];
    cx.spawn(async (cx) => {
      try {
        this.choices = await knownAgents({ on: props().newMenu.machine });
        setShared(KNOWN, { ...shared(KNOWN), [where]: this.choices });
      } catch { this.failed = true; }
      cx.notify();
    });
  }

  newMenu(t) {
    const { space, folder, machine, pane } = props().newMenu;
    // Where new sessions open: a tab of their own, or beside the session already in that folder.
    const place = shared(PLACE) === "split" ? "split" : "tab";
    const start = (extra, cx) => {
      const overlay = props().overlay;
      const beside = place === "split" ? (pane && panes().some((p) => p.pane === pane) ? pane : anchorPane(space)) : null;
      if (!beside) {
        closeOverlay(overlay);
        run("tab.new", { space, ...(folder ? { folder } : {}), ...extra });
        return;
      }
      // Beside: focus that pane first (it may be in another space), then split it.
      cx.spawn(async (cx) => {
        run("pane.focus", { pane: beside });
        await waitFor(cx, () => panes().find((p) => p.pane === beside)?.focused);
        run("terminal.open", { ...(folder ? { folder } : {}), ...(extra.argv ? { argv: extra.argv } : {}), place: "right" });
        closeOverlay(overlay);
      });
    };
    const seg = (id, label) => div()
      .id(`place-${id}`)
      .flex_1()
      .h(24)
      .rounded(6)
      .flex()
      .items_center()
      .justify_center()
      .text_size(11.5)
      .cursor_pointer()
      .when(place === id, (el) => el.bg(t.selected).text_color(t.foreground))
      .when(place !== id, (el) => el.text_color(t.muted).hover((s) => s.text_color(t.foreground)))
      .on_click(() => setShared(PLACE, id))
      .child(label);
    const item = (id, pic, name, action) => h_flex()
      .id(id)
      .h(31)
      .px(8)
      .gap(9)
      .rounded(7)
      .flex_none()
      .items_center()
      .text_color(t.foreground)
      .hover((el) => el.bg(t.hover))
      .on_click(action)
      .child(pic)
      .child(div().flex_1().truncate().child(name));
    // Copilot is left out: the person doesn't want it offered.
    const installed = (this.choices ?? []).filter((a) => a.installed && a.key !== "copilot");
    return v_flex()
      .w_full()
      .p(5)
      .bg(t.popover)
      .text_size(12.8)
      .child(div().px(8).pt(4).pb(6).text_size(11).text_color(t.dim).truncate().child(`New in ${shortFolder(folder, machine)}`))
      .child(h_flex().mx(4).mb(5).p(2).gap(2).rounded(8).bg(t.raised).flex_none()
        .child(seg("tab", "New tab"))
        .child(seg("split", "Side by side")))
      .child(item("nm-terminal", svg("icons/shell.svg").size(14).flex_none(), "Terminal", (_e, cx) => start({}, cx)))
      .children(installed.map((a) => item(`nm-${a.key}`, icon(a, 14, t.foreground) ?? div().w(14).flex_none(), a.name, (_e, cx) => start({ name: a.name, argv: a.run }, cx))))
      .when(installed.length === 0, (el) => el.child(div().px(8).py(6).text_size(11.5).text_color(t.dim)
        .child(this.failed ? "Could not check installed agents" : "Checking installed agents…")));
  }

  // Opens the "New here" popup for a space (the folder its name stands for) or an agent (its live folder).
  openNewMenu(target) {
    const cached = (shared(KNOWN)?.[target.machine ?? ""] ?? []).filter((a) => a.installed).length;
    openOverlay({ mod: "my-agents", kind: "popup", width: 240, height: 79 + (1 + Math.max(1, cached)) * 31, props: { newMenu: target } });
  }

  // Puts the space's running agents (only those: see agentPanes) into one tab, side by side:
  // the shown tab when an agent is there, else the first tab with one. Each splits the biggest
  // tile along its longer side, so 2 are a row, 3 one + two stacked, 4 a grid.
  gather(sp, cx) {
    const mine = agentPanes(sp);
    const tabsWith = new Set(mine.map((p) => p.tab));
    if (tabsWith.size < 2 || this.moving) return;
    const shown = sp.tabs.find((tab) => tab.active) ?? sp.tabs[0];
    const target = tabsWith.has(shown?.id) ? shown : sp.tabs.find((tab) => tabsWith.has(tab.id));
    const here = mine.filter((p) => p.tab === target.id);
    const anchor = (here.find((p) => p.focused) ?? here.at(-1))?.pane;
    const moving = mine.filter((p) => p.tab !== target.id).map((p) => p.terminal);
    if (!anchor || !moving.length) return;
    this.moving = true;
    run("space.select", { id: sp.id });
    run("tab.select", { id: target.id });
    cx.spawn(async (cx) => {
      try {
        if (!(await waitFor(cx, () => focused()?.tab === target.id))) return;
        await bringBeside(cx, moving, target.id, anchor);
      } finally {
        this.moving = false;
        cx.notify();
      }
    });
  }

  // The other way: every terminal of a space's shown tab, past the first, gets a tab of its own.
  separate(sp, cx) {
    const target = sp.tabs.find((tab) => tab.active) ?? sp.tabs[0];
    const rest = panes().filter((p) => p.terminal && p.tab === target?.id).slice(1).map((p) => p.terminal);
    if (!rest.length || this.moving) return;
    this.moving = true;
    run("space.select", { id: sp.id });
    cx.spawn(async (cx) => {
      try {
        if (!(await waitFor(cx, () => focused()?.space === sp.id))) return;
        for (const terminal of rest) {
          if (!(await moveTerminal(cx, terminal, "tab", null, (p) => p.tab !== target.id))) break;
        }
      } finally {
        this.moving = false;
        cx.notify();
      }
    });
  }

  // On a hovered space header: side by side when its running agents are in several tabs,
  // back to tabs when its shown tab holds several terminals.
  arrangeButton(t, sp) {
    const all = panes();
    const target = sp.tabs.find((tab) => tab.active) ?? sp.tabs[0];
    const tabsWith = new Set(agentPanes(sp, all).map((p) => p.tab));
    const inTarget = all.filter((p) => p.terminal && p.tab === target?.id).length;
    const join = tabsWith.size > 1;
    if (!join && inTarget < 2) return null;
    return div()
      .id(`arrange-${sp.id}`)
      .flex_none()
      .p(2)
      .rounded(4)
      .text_color(t.dim)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip(join ? "Show all sessions side by side in one tab" : "Put each session in its own tab")
      .on_click((_e, cx) => {
        cx.stop_propagation();
        this.hovered = null;
        join ? this.gather(sp, cx) : this.separate(sp, cx);
        cx.notify();
      })
      .child(svg(`mods/my-agents/${join ? "columns" : "tabs"}.svg`).size(13));
  }

  // The >_ button on a hovered space header or agent row.
  newButton(t, id, target) {
    return div()
      .id(`new-${id}`)
      .flex_none()
      .p(2)
      .rounded(4)
      .text_color(t.dim)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip(`New terminal in ${shortFolder(target.folder, target.machine)}`)
      .on_click((_e, cx) => {
        cx.stop_propagation();
        this.hovered = null;
        this.openNewMenu(target);
        cx.notify();
      })
      .child(svg("mods/workspace-chrome/terminal.svg").size(13));
  }

  // Right-click on an agent: Open beside, Move to its own tab, Pin, Copy session link, Close (the my-menu mod).
  agentMenu(address, name) {
    openOverlay({ mod: "my-menu", kind: "popup", width: 220, height: 184, props: { tab: "agent", target: { terminal: address, name } } });
  }

  peek(addr) {
    run("terminal.peek", { terminal: addr });
  }

  // Asks first, then ends the agent's terminal; a tab or space left empty closes with it.
  askClose(address, name) {
    openOverlay({
      mod: "confirm",
      kind: "dialog",
      width: 400,
      height: 180,
      props: {
        title: "Close agent?",
        detail: `${name || address} (${address}) will stop and its terminal will close. If it is the last terminal in its tab or space, that closes too.`,
        command: { name: "terminal.kill", args: { terminal: address } },
      },
    });
  }

  // The x shown on a hovered row.
  closeButton(t, address, name) {
    return div()
      .id(`close-${address}`)
      .flex_none()
      .p(2)
      .rounded(4)
      .text_color(t.dim)
      .cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.blocked))
      .tooltip("Close agent")
      .on_click((_e, cx) => {
        cx.stop_propagation();
        this.hovered = null;
        this.askClose(address, name);
        cx.notify();
      })
      .child(svg("mods/workspace-chrome/x.svg").size(13));
  }

  // Live sub-agents of `addr`, depth first, each with the tree lines in front of it.
  tree(all, addr, lead = []) {
    const kids = all.filter((k) => k.parent === addr && k.state === "live");
    return kids.flatMap((k, i) => {
      const last = i === kids.length - 1;
      return [
        { t: k, lines: [...lead, last ? "└" : "├"] },
        ...this.tree(all, k.address, [...lead, last ? "" : "│"]),
      ];
    });
  }

  subRow(t, s, shown, compact) {
    const k = s.t;
    const st = kidStatus(k, this.listed);
    const pic = icon(k.program, 14, t.foreground);
    const on = k.address === shown;
    const label = k.name || k.template || k.program?.name || k.address;
    return h_flex()
      .id(`sub-${k.address}`)
      .pl(39)
      .pr(8)
      .rounded(8)
      .h(26)
      .flex_none()
      .gap(0)
      .items_center()
      .text_size(12.5)
      .when(on, (el) => el.bg(t.raised))
      .hover((s) => s.bg(t.hover))
      .on_hover((hovered, cx) => {
        if (hovered) this.hovered = k.address;
        else if (this.hovered === k.address) this.hovered = null;
        cx.notify();
      })
      .on_click(() => (this.listed.has(k.address) ? run("pane.focus", { terminal: k.address }) : this.peek(k.address)))
      .on_mouse_down("right", () => this.agentMenu(k.address, label))
      .children(s.lines.map(l => div().self_start().mt(-4).w(9).h(17).mr(4).flex_none()
        .when(Boolean(l), el => el.border_l(1.5).border_color(t.input))
        .when(l === "└" || l === "├", el => el.border_b(1.5).rounded_bl(6))))
      .when(Boolean(pic), el => el.child(div().mr(8).child(pic)))
      .child(div().flex_1().truncate().text_color(on ? t.foreground : t.muted).child(label))
      .when(this.hovered === k.address, (el) => el.child(div().mr(4).child(this.closeButton(t, k.address, label))))
      .child(this.status(t, { status: st }, compact));
  }

  // compact: a ! for blocked where a header already says "Needs you".
  status(t, a, compact = false) {
    const color = t[a.status] ?? t.dim;
    if (a.status === "working") return svg("mods/workspace-chrome/spinner.svg").size(12).mx(1).flex_none().text_color(t.working).spin(900);
    if (a.status === "blocked" && compact) return div().size(14).flex_none().rounded(4).bg(t.blocked + "26").text_size(10.5).font_bold().text_color(t.blocked).flex().items_center().justify_center().child("!");
    if (a.status === "blocked") return div().flex_none().px(6).h(18).rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).flex().items_center().child("Needs you");
    // Idle: a ring; done: a dot.
    if (a.status === "idle") return div().size(7).mx(3).flex_none().rounded(4).border(1.5).border_color(t.idle ?? t.dim);
    return div().size(7).mx(3).flex_none().rounded(4).bg(a.status === "done" ? color : t.dim + "00");
  }

  render(cx) {
    const t = theme();
    if (props()?.sortMenu) return this.sortMenu(t);
    if (props()?.newMenu) return this.newMenu(t);
    const collapsed = narrow();
    const sort = sortOf();
    let list = agents();
    this.listed = new Map(list.map((a) => [a.address, a.status]));
    const all = terminals();
    this.migratePins(all);
    const shown = focused()?.agent;
    const now = Date.now();
    this.track(list, now);
    // A kept sub-agent (one with a pane) is in agents() too: where a tree shows
    // it, it gets no row of its own, unless it's pinned.
    const nested = new Set(collapsed ? [] : list.flatMap((a) => this.tree(all, a.address).map((s) => s.t.address)));
    list = list.filter((a) => a.pinned || !nested.has(a.address));
    const tabCounts = new Map();
    for (const a of list) tabCounts.set(a.tab, (tabCounts.get(a.tab) ?? 0) + 1);
    const byPriority = sort.id === "priority";
    // A helper's done is its own row's news: it doesn't pull a working parent out of Working.
    const kidRank = (k) => { const s = kidStatus(k, this.listed); return RANK[s === "done" ? "idle" : s] ?? 0; };
    const urgency = new Map(list.map((a) => [a.address, Math.max(this.rank(a), ...this.tree(all, a.address).map((s) => kidRank(s.t)))]));
    const rankOf = (a) => urgency.get(a.address);
    // Grouped: agents follow the spaces' own order (a stable sort keeps their order inside a space).
    const spaceList = spaces();
    const spaceAt = new Map(spaceList.map((s, i) => [s.id, i]));
    const placeOf = (a) => spaceAt.get(a.space) ?? spaceList.length;
    if (byPriority) list = [...list].sort((x, y) => rankOf(y) - rankOf(x) || this.since(y) - this.since(x) || y.seq - x.seq);
    else list = [...list].sort((x, y) => placeOf(x) - placeOf(y));
    const pinned = list.filter((a) => a.pinned);
    const rest = list.filter((a) => !a.pinned);
    list = [...pinned, ...rest];
    setAgentOrder(list.map((a) => a.address));

    const withKids = (a, i) => {
      const subs = collapsed ? [] : this.tree(all, a.address);
      const r = row(a, i, subs);
      if (this.folded.has(a.address)) return [r];
      return [r, ...subs.map((s) => this.subRow(t, s, shown, byPriority))];
    };

    // The fold chevron; folded, the count too, colored by the most urgent one.
    const fold = (a, subs) => {
      const sts = subs.map((s) => kidStatus(s.t, this.listed));
      const top = sts.reduce((m, s) => ((RANK[s] ?? 0) > (RANK[m] ?? 0) ? s : m), null);
      const open = !this.folded.has(a.address);
      return div()
        .id(`fold-${a.address}`)
        .h(18)
        .px(3)
        .gap(3)
        .flex()
        .items_center()
        .rounded(4)
        .text_size(11)
        .text_color(open ? t.dim : (t[top] ?? t.dim))
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => {
          cx.stop_propagation();
          open ? this.folded.add(a.address) : this.folded.delete(a.address);
          cx.notify();
        })
        .child(svg(`mods/workspace-chrome/chevron-${open ? "down" : "right"}.svg`).size(11).flex_none())
        .when(!open, (el) => el.child(String(subs.length)));
    };

    // A row reads "space \u00b7 detail": the detail is a tab someone named or the
    // agent's own title, never an automatic tab number unless two rows would
    // otherwise read the same.
    // Read the pane snapshot once: every host read copies the whole list into JS.
    const paneList = panes();
    const leads = leadPanes(paneList);
    const cwdOf = new Map(paneList.map((p) => [p.pane, p.cwd]));
    const spaceById = new Map(spaceList.map((s) => [s.id, s]));
    const tabs = new Map(spaces().flatMap(s => s.tabs).map(tab => [tab.id, tab]));
    const labels = new Map(list.map(a => {
      const tab = tabs.get(a.tab);
      const many = tabCounts.get(a.tab) > 1;
      return [a.address, tab ? title(many ? { ...tab, named: false } : tab, many ? a : leads.get(a.tab)) : (a.title || a.program?.name || "")];
    }));
    const label = (a) => labels.get(a.address);
    const detail = new Map(list.map(a => [a.address, /^\d+$/.test(label(a)) ? null : label(a)]));
    const seen = {};
    for (const a of list) { const k = `${a.space_name}\u0000${detail.get(a.address) ?? ""}`; seen[k] = (seen[k] ?? 0) + 1; }
    for (const a of list) {
      if (detail.get(a.address) == null && seen[`${a.space_name}\u0000`] > 1) detail.set(a.address, label(a));
    }

    const row = (a, i, subs = []) => {
      const pic = icon(a.program, 16, t.foreground);
      const more = detail.get(a.address);
      // An agent on another machine (`vps/t7`) says which.
      const machine = a.address.includes("/") ? a.address.split("/")[0] : null;
      if (collapsed) {
        return h_flex()
          .id(`ag-${a.address}`)
          .h(26)
          .mx(6)
          .px(2)
          .rounded(6)
          .flex_none()
          .items_center()
          .gap(4)
          .when(a.focused, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click(() => run("pane.focus", { pane: a.pane }))
          .on_mouse_down("right", () => this.agentMenu(a.address, a.program?.name))
          .child(div().flex_1().min_w(0).whitespace_nowrap().text_right().text_color(a.focused ? t.foreground : t.muted).child(String(i + 1)))
          .child(h_flex().w(14).flex_none().items_center().justify_center().child(this.status(t, a, true)));
      }
      const when = this.since(a);
      const idle = a.status === "idle" && !a.focused;
      const isPinned = a.pinned;
      const pin = div()
        .id(`pin-${a.address}`)
        .flex_none()
        .p(2)
        .rounded(4)
        .text_color(t.dim)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .tooltip(isPinned ? "Unpin" : "Pin to the top")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          run("terminal.pin", { terminal: a.address, pinned: !isPinned });
          // The row moves away from under the pointer, and no hover-out comes.
          this.hovered = null;
          cx.notify();
        })
        .child(svg(`mods/workspace-chrome/${isPinned ? "pin-off" : "pin"}.svg`).size(13));
      // Under a space header the space goes without saying; an automatic tab number says nothing.
      // Without a space header above (priority, pinned) the row names its space.
      const full = byPriority || isPinned;
      const name = full ? a.space_name || label(a) : more ?? (/^\d+$/.test(label(a)) ? a.program?.name || label(a) : label(a));
      return h_flex()
        .id(`ag-${a.address}`)
        .px(8)
        .h(30)
        .flex_none()
        .rounded(8)
        .items_center()
        .gap(9)
        .when(a.focused, (el) => el.bg(t.selected))
        .cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_hover((on, cx) => {
          if (on) this.hovered = a.address;
          else if (this.hovered === a.address) this.hovered = null;
          cx.notify();
        })
        .on_click(() => run("pane.focus", { pane: a.pane }))
        .on_mouse_down("right", () => this.agentMenu(a.address, name))
        .when(Boolean(pic), el => el.child(div().id(`agent-fold-${a.address}`)
          .when(subs.length > 0, el => el.on_click((_e, cx) => {
            cx.stop_propagation();
            this.folded.has(a.address) ? this.folded.delete(a.address) : this.folded.add(a.address);
            cx.notify();
          })).child(pic)))
        .child(h_flex().flex_1().min_w(0).gap(5).items_center()
          .child(div().min_w(0).max_w(full && more ? 120 : 200).truncate().text_color(idle ? t.muted : t.foreground).child(name))
          .when(full && Boolean(more), el => el.child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(`\u00b7 ${more}`))))
        .when(Boolean(machine), el => el.child(div().text_size(10).text_color(t.dim).child(machine)))
        .when(subs.length > 0, el => el.child(fold(a, subs)))
        .when(this.hovered === a.address, el => el
          .child(this.newButton(t, a.address, { space: a.space, pane: a.pane, folder: cwdOf.get(a.pane) || spaceById.get(a.space)?.folder || "", machine: spaceById.get(a.space)?.machine ?? null }))
          .child(pin)
          .child(this.closeButton(t, a.address, name)))
        .when(this.hovered !== a.address && Boolean(when), el => el.child(div().flex_none().text_size(11).text_color(t.dim).child(duration(now - when))))
        .child(this.status(t, a, byPriority && !isPinned));
    };

    // Groups in list order: spaces (grouped) or priority sections. Agents of a
    // space are next to each other in agents(), so neighbours make a group.
    const groups = pinned.length ? [{ id: "pinned", label: "Pinned", status: null, members: pinned }] : [];
    if (byPriority) {
      for (const a of rest) {
        const r = rankOf(a) || RANK.idle;
        const id = `sec-${r}`;
        if (groups.at(-1)?.id === id) groups.at(-1).members.push(a);
        else groups.push({ id, label: SECTION[r], status: SECTION_STATUS[r], members: [a] });
      }
    } else {
      // Every space gets a header, even one without agents, since the Spaces list is hidden.
      const bySpace = new Map();
      for (const a of rest) {
        if (!bySpace.has(a.space)) bySpace.set(a.space, []);
        bySpace.get(a.space).push(a);
      }
      for (const sp of spaceList) groups.push({ id: `sp-${sp.id}`, space: sp, label: sp.name || "~", status: null, members: bySpace.get(sp.id) ?? [] });
      for (const [id, members] of bySpace) {
        if (!spaceAt.has(id)) groups.push({ id: `sp-${id}`, space: null, label: members[0].space_name || "", status: null, members });
      }
    }

    // A space's header: click shows the space, right-click opens its menu (rename, close...),
    // the chevron folds its agents.
    const spaceHeader = (g) => {
      const sp = g.space;
      const open = !this.folded.has(g.id);
      const top = g.members.reduce((m, a) => ((RANK[a.status] ?? 0) > (RANK[m] ?? 0) ? a.status : m), null);
      return h_flex()
        .id(g.id)
        .mt(6)
        .px(8)
        .h(28)
        .flex_none()
        .gap(6)
        .items_center()
        .rounded(6)
        .text_size(12)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_hover((on, cx) => {
          if (on) this.hovered = g.id;
          else if (this.hovered === g.id) this.hovered = null;
          cx.notify();
        })
        .on_click(() => sp && run("space.select", { id: sp.id }))
        .when(Boolean(sp), (el) => el.on_mouse_down("right", () =>
          openOverlay({ mod: "my-menu", kind: "popup", width: 200, height: 260, props: { tab: "space", target: { id: sp.id } } })))
        .child(svg("mods/workspace-chrome/folder.svg").size(13).flex_none().text_color(sp?.active ? t.accent : t.dim))
        .child(div().min_w(0).truncate().when(Boolean(sp?.active), (el) => el.font_semibold()).text_color(sp?.active ? t.foreground : t.muted).child(g.label))
        .when(Boolean(sp?.machine), (el) => el.child(div().flex_none().text_size(10).text_color(t.dim).child(sp.machine)))
        .when(g.members.length === 0, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("no agents")))
        .child(div().flex_1())
        .when(Boolean(sp) && this.hovered === g.id, (el) => {
          const arrange = this.arrangeButton(t, sp);
          return el
            .child(this.newButton(t, g.id, { space: sp.id, folder: spaceFolder(sp, paneList), machine: sp.machine }))
            .when(Boolean(arrange), (el) => el.child(arrange));
        })
        .when(!open && Boolean(top) && top !== "idle", (el) => el.child(this.status(t, { status: top }, true)))
        .when(g.members.length > 0, (el) => el.child(
          h_flex()
            .id(`fold-${g.id}`)
            .flex_none()
            .px(3)
            .h(18)
            .gap(3)
            .items_center()
            .rounded(4)
            .text_size(11)
            .text_color(t.dim)
            .hover((s) => s.bg(t.hover).text_color(t.foreground))
            .on_click((_e, cx) => {
              cx.stop_propagation();
              open ? this.folded.add(g.id) : this.folded.delete(g.id);
              cx.notify();
            })
            .when(!open, (el) => el.child(String(g.members.length)))
            .child(svg(`mods/workspace-chrome/chevron-${open ? "down" : "right"}.svg`).size(11).flex_none())));
    };

    // A group's header; it folds the group. Folded, it says how many and the most urgent state.
    const header = (g) => {
      if ("space" in g) return spaceHeader(g);
      const open = !this.folded.has(g.id);
      const top = g.members.reduce((m, a) => ((RANK[a.status] ?? 0) > (RANK[m] ?? 0) ? a.status : m), null);
      return h_flex()
        .id(g.id)
        .px(8)
        .pt(8)
        .h(30)
        .flex_none()
        .gap(6)
        .items_center()
        .text_size(11)
        .font_medium()
        .cursor_pointer()
        .hover((s) => s.text_color(t.foreground))
        .on_click((_e, cx) => {
          open ? this.folded.add(g.id) : this.folded.delete(g.id);
          cx.notify();
        })
        .child(div().truncate().text_color(t[g.status] ?? t.dim).child(g.label))
        .when(byPriority || !open, (el) => el.child(div().text_color(t.dim).child(String(g.members.length))))
        .child(div().flex_1())
        .when(!open, (el) => el
          .when(!byPriority && top && top !== "idle", (el) => el.child(this.status(t, { status: top }, true)))
          .child(svg("mods/workspace-chrome/chevron-right.svg").size(11).flex_none().text_color(t.dim)));
    };
    const rows = collapsed
      ? list.flatMap(withKids)
      : groups.flatMap((g) => [header(g), ...(this.folded.has(g.id) ? [] : g.members.flatMap(withKids))]);

    return v_flex()
      .size_full()
      .min_h(0)
      .bg(t.chrome)
      .border_t(1)
      .border_color(t.border)
      .text_size(13)
      .when(!collapsed, (el) =>
        el.child(
          h_flex()
            .px(16)
            .h(41)
            .pt(14)
            .pb(5)
            .flex_none()
            .items_center()
            .justify_between()
            .child(div().text_size(11.5).font_medium().text_color(t.dim).child("Agents"))
            .child(h_flex().gap(8).items_center()
              // New space: the Spaces list's + button, now that the list is hidden.
              .child(
                div()
                  .id("space-new")
                  .text_color(t.dim)
                  .hover((s) => s.text_color(t.foreground))
                  .on_click(() => run("space.new"))
                  .tooltip("New space")
                  .child(svg("mods/workspace-chrome/plus.svg").size(14)),
              )
              .child(
              div()
                .id("ag-sort")
                .text_size(11)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(() => openOverlay({ mod: "my-agents", kind: "popup", width: 200, height: 140, props: { sortMenu: true } }))
                .tooltip(`Sort agents: ${sort.label}`)
                .child(svg(`mods/workspace-chrome/${sort.icon}.svg`).size(14)),
              )),
        ),
      )
      .when(list.length === 0 && !collapsed && (byPriority || spaceList.length === 0), (el) =>
        el.child(div().px(12).text_size(12).text_color(t.dim).child("No agent status yet. Agents show up here when they report their status. Older versions and agents inside tmux may not.")),
      )
      .child(v_flex().id("ag-list").flex_1().min_h(0).px(collapsed ? 0 : 8).overflow_y_scrollbar().mode("always").children(rows))
      .when(collapsed, (el) =>
        el.child(
          h_flex()
            .h(28)
            .items_center()
            .justify_center()
            .child(
              div()
                .id("collapse")
                .text_size(13)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(toggleSidebar)
                .child("»"),
            ),
        ),
      );
  }
}
