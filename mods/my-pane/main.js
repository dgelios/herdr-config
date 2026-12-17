// A pane's header, for layouts that frame their panes:
//   { "tab": "active", "pane": { "header": { "content": { "mod": "my-pane" } } } }
// Shows the program's icon (the app's program table), the agent's name or
// the terminal's title, the folder, and the agent's status; buttons split, zoom and close
// this pane. Props from the app: { pane, terminal }. Click: focus the pane.
// Personal: every button has a tooltip, and a pane sharing its tab with other terminals
// gets "Back to its own tab" (the Agents list, my-agents, does the move: see my-menu/arrange.js).
// A link button copies a line that points another agent at this session (session-link.js).

import { View, div, svg, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, props, run, theme, home, layout, setShared, notify } from "herdr";
import { sessionLink } from "./session-link.js";

// A move handed to the Agents list (my-agents runs it on its "job" command).
const JOB = "my-agents.job";
function agentsListShown() {
  const walk = (node) => !!node && !node.hidden && (node.content?.mod === "my-agents" || (node.children ?? []).some(walk));
  return walk(layout());
}

// This pane's terminal to a tab of its own. The move parks the pane (this header goes with it),
// so it runs in the Agents list, which stays.
function backToTab(terminal) {
  if (!agentsListShown()) {
    notify({ title: "Show the sidebar first", body: "Moving a pane back to its own tab works while the Agents list is shown (Ctrl+Shift+B).", level: "info" });
    return;
  }
  setShared(JOB, { kind: "own-tab", terminals: [terminal] });
  run("my-agents.job");
}

// Match the first visible tab frame, including the active child of a stack.
function paneFrame(node) {
  if (!node || node.hidden) return null;
  if (node.content?.tab && node.content.pane) return node.content.pane;
  let children = node.children ?? [];
  if (node.type === "stack") {
    const visible = children.filter(child => !child.hidden);
    children = [visible.find(child => child.id === node.active) ?? visible[0]];
  }
  for (const child of children) {
    const frame = paneFrame(child);
    if (frame) return frame;
  }
  return null;
}

function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

function folder(cwd) {
  if (!cwd) return "";
  const h = home();
  return cwd === h ? "~" : cwd.startsWith(h + "/") ? "~" + cwd.slice(h.length) : cwd;
}

export default class Pane extends View {
  init() { this.hovered = false; }

  me() {
    return panes().find((p) => p.pane === props()?.pane);
  }

  button(t, id, icon, command, args, tip) {
    return div()
      .id(id)
      .p(3)
      .rounded(4)
      .text_color(t.dim)
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip(tip)
      .on_click((_e, cx) => {
        cx.stop_propagation();
        typeof command === "function" ? command(cx) : run(command, args);
      })
      .child(svg(`mods/my-pane/${icon}.svg`).size(14));
  }

  // Copies the session link; the lookup runs in this header's task (it lives as long as the pane).
  copyLink(terminal, cx) {
    cx.spawn(async (cx) => {
      let text = null;
      try { text = await sessionLink(terminal); } catch {}
      text = text || `Herdr session ${terminal}. While it runs: hc read ${terminal} --lines 200 shows its screen.`;
      cx.write_to_clipboard(text);
      notify({ title: "Session link copied", body: "Paste it to an agent in any space so it can look at this session.", level: "success", icon: "mods/my-pane/link.svg", timeout: 4000 });
    });
  }

  render(cx) {
    const t = theme();
    const p = this.me();
    if (!p) return div();
    const name = p.name || ((p.program?.agent || p.program?.shell) && p.program.name) || p.title || p.program?.name || "shell";
    const pic = icon(p.program, 14, t.dim);
    const st = p.status;
    const pane = p.pane;
    const bottom = paneFrame(layout())?.header?.position === "bottom";
    const all = panes();
    const shared = Boolean(p.terminal) && all.filter((x) => x.tab === p.tab && x.terminal).length > 1;
    return h_flex()
      .id(`pane-head-${pane}`)
      .size_full()
      .px(10)
      .gap(8)
      .items_center()
      .bg(t.background)
      .when(bottom, el => el.border_t(1))
      .when(!bottom, el => el.border_b(1))
      .border_color(t.border)
      .text_size(12)
      .on_hover((hovered, cx) => { this.hovered = hovered; cx.notify(); })
      .on_click(() => run("pane.focus", { pane }))
      .when(Boolean(pic), (el) => el.child(pic))
      .child(div().flex_none().truncate().max_w(260).font_medium().text_color(t.foreground).child(name))
      .child(div().flex_1().truncate().text_color(t.dim).child(folder(p.cwd)))
      .when(st === "working", el => el.child(svg("mods/workspace-chrome/spinner.svg").size(12).flex_none().text_color(t.working).spin(900)))
      .when(st === "blocked", el => el.child(div().flex_none().px(6).h(18).flex().items_center().rounded(5).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).child("Needs you")))
      .when(st === "done", el => el.child(div().size(7).flex_none().rounded(4).bg(t.done)))
      .when(this.hovered, el => el
        .when(shared, el => el.child(this.button(t, `ph-t-${pane}`, "tabs", () => backToTab(p.terminal), null, "Back to its own tab (keeps running)")))
        .when(Boolean(p.terminal), el => el.child(this.button(t, `ph-l-${pane}`, "link", (cx) => this.copyLink(p.terminal, cx), null, "Copy session link: paste it to an agent in another space")))
        .child(this.button(t, `ph-r-${pane}`, "split-right", "pane.split", { direction: "right", pane }, "Split right: new terminal beside"))
        .child(this.button(t, `ph-d-${pane}`, "split-down", "pane.split", { direction: "down", pane }, "Split down: new terminal below"))
        .child(this.button(t, `ph-z-${pane}`, p.zoomed ? "unzoom" : "zoom", "pane.zoom", { pane }, p.zoomed ? "Unzoom: show the other panes again" : "Zoom: fill the tab with this pane"))
        .child(this.button(t, `ph-x-${pane}`, "close", "pane.close", { pane }, "Close pane (ends its terminal)")));
  }
}
