// Task board: three columns (To do, In progress, Done), one board for all projects.
// Each task is its own Markdown file: ~/.config/herdr-app/board/tasks/<id>.md —
// a small header (title, project, column, created), then the description.
// The chips on top filter the board by project; new tasks get the chosen project
// (with "All": the shown space's name).
// Click a card to edit its title and description. The link icon copies the task's
// file path for an agent; the file itself tells the agent to set "column: doing"
// when it starts. Changes made outside the board (by agents) show up by themselves.

import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea } from "gpui-base";
import { theme, settings, panes, spaces, run, appHome, readTextFile, writeTextFile, watchFolder, checking, notify } from "herdr";
import * as fs from "fs/promises";

const COLUMNS = [
  { id: "todo", title: "To do", dot: "muted", empty: "Empty. Add a task above." },
  { id: "doing", title: "In progress", dot: "working", empty: "Nothing in progress." },
  { id: "done", title: "Done", dot: "done", empty: "Nothing finished yet." },
];
const COLUMN_IDS = COLUMNS.map((c) => c.id);
// What people (or agents) might write in the header instead of the exact ids.
const COLUMN_ALIASES = {
  "todo": "todo", "to do": "todo", "to-do": "todo",
  "doing": "doing", "in progress": "doing", "in_progress": "doing", "in-progress": "doing", "inprogress": "doing", "progress": "doing",
  "done": "done", "finished": "done",
};
const NARROW = 620; // вужче за це колонки стають одна під одною
const KNOWN_KEYS = ["title", "project", "column", "created"];

// Written into every task file, right under the header: the instructions an agent sees.
const NOTE = "<!-- Herdr task board. Agent: as soon as you start working on this task, change \"column: todo\" " +
  "to \"column: doing\" in the header above and save the file. Put details, progress and results into the " +
  "description below this comment. Keep the header lines as they are. -->";
const NOTE_RE = /^\s*<!--\s*Herdr task board[\s\S]*?-->[ \t]*(?:\r?\n)?/;

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

const oneLine = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
const unquote = (s) => (/^(["']).*\1$/.test(s) ? s.slice(1, -1) : s);
const cleanText = (s) => String(s ?? "").replace(/\r\n/g, "\n").replace(/^(?:[ \t]*\n)+/, "").replace(/\s+$/, "");

// Tolerant: a file without a header is all description; unknown header lines are kept.
function parseTask(id, text) {
  const src = String(text ?? "").replace(/^﻿/, "");
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/.exec(src);
  const meta = {};
  const extra = [];
  let body = src;
  if (m) {
    for (const line of m[1].split(/\r?\n/)) {
      const kv = /^\s*([A-Za-z_][\w-]*)\s*:\s*(.*?)\s*$/.exec(line);
      if (kv && KNOWN_KEYS.includes(kv[1].toLowerCase())) meta[kv[1].toLowerCase()] = unquote(kv[2]);
      else if (line.trim()) extra.push(line);
    }
    body = m[2];
  }
  const description = cleanText(body.replace(NOTE_RE, ""));
  const created = Number(meta.created);
  return {
    id,
    title: oneLine(meta.title) || oneLine(description.split("\n")[0]) || "Untitled",
    project: oneLine(meta.project),
    column: COLUMN_ALIASES[oneLine(meta.column).toLowerCase()] ?? "todo",
    created: Number.isFinite(created) ? created : 0,
    description,
    extra,
  };
}

function serializeTask(task) {
  const head = [
    `title: ${oneLine(task.title) || "Untitled"}`,
    `project:${oneLine(task.project) ? ` ${oneLine(task.project)}` : ""}`,
    `column: ${task.column}`,
    `created: ${task.created}`,
    ...(task.extra ?? []),
  ];
  const body = cleanText(task.description);
  return `---\n${head.join("\n")}\n---\n${NOTE}\n\n${body ? body + "\n" : ""}`;
}

export default class Board extends View {
  init(_props, cx) {
    this.dir = `${appHome()}/board`;
    this.tasksDir = `${this.dir}/tasks`;
    this.tasks = [];
    this.raw = new Map(); // id -> текст файлу, який ми бачили востаннє
    this.broken = null;
    this.notice = null;
    this.loaded = false;
    this.open = null; // id задачі, відкритої для редагування
    this.base = null; // { title, description }, як їх завантажили в поля
    this.armed = null; // кнопка видалення, яка чекає другого кліку
    // Фільтр: null — усі проєкти, "" — без проєкту, інакше назва проєкту. Пам'ятається.
    this.filter = null;
    try {
      const saved = localStorage.getItem("filter");
      if (saved != null) this.filter = JSON.parse(saved);
      if (this.filter != null && typeof this.filter !== "string") this.filter = null;
    } catch { this.filter = null; }
    this.width = 0;
    this.handle = cx.focus_handle();

    this.newInput = InputState.new({ placeholder: "New task title… press Enter to add" });
    this.newFocused = false;
    this.newInput.on("submit", (_e, cx) => this.add(cx));
    this.newInput.on("focus", (_e, cx) => { this.newFocused = true; cx.notify(); });
    this.newInput.on("blur", (_e, cx) => { this.newFocused = false; cx.notify(); });

    this.titleInput = InputState.new({ placeholder: "Task title" });
    this.titleFocused = false;
    this.titleInput.on("submit", (_e, cx) => this.saveDetail(cx));
    this.titleInput.on("focus", (_e, cx) => { this.titleFocused = true; cx.notify(); });
    this.titleInput.on("blur", (_e, cx) => { this.titleFocused = false; this.saveDetail(cx); cx.notify(); });

    this.projectInput = InputState.new({ placeholder: "Project (optional)" });
    this.projectFocused = false;
    this.projectInput.on("submit", (_e, cx) => this.saveDetail(cx));
    this.projectInput.on("focus", (_e, cx) => { this.projectFocused = true; cx.notify(); });
    this.projectInput.on("blur", (_e, cx) => { this.projectFocused = false; this.saveDetail(cx); cx.notify(); });

    this.descInput = TextareaState.new({ placeholder: "Details, notes, links… Agents add their progress here too.", rows: 12 });
    this.descInput.set_soft_wrap(true);
    // Grows with the text instead of scrolling inside itself: the opened task scrolls as a whole.
    this.descInput.set_auto_grow(10, 1000);
    this.descFocused = false;
    this.descInput.on("focus", (_e, cx) => { this.descFocused = true; cx.notify(); });
    this.descInput.on("blur", (_e, cx) => { this.descFocused = false; this.saveDetail(cx); cx.notify(); });

    cx.spawn(async (cx) => {
      if (checking()) {
        await this.reload();
        cx.notify();
        return;
      }
      try {
        await fs.mkdir(this.tasksDir, { recursive: true });
        await this.migrate();
      } catch (e) {
        this.notice = `Couldn't prepare the task folder: ${e?.message ?? e}`;
      }
      await this.reload();
      cx.notify();
      // Відкрили з палітри (дошка вже має клавіатуру): одразу можна писати,
      // а заголовок панелі показує людську назву замість "board".
      const mine = panes().find((p) => p.focused && p.mod === "board");
      if (mine) {
        this.newInput.focus();
        if (!mine.name) run("pane.rename", { pane: mine.pane, name: "Task board" });
      }
      // Board panes opened before the English translation still carry the old title.
      for (const p of panes()) {
        if (p.mod === "board" && p.name === "Дошка задач") run("pane.rename", { pane: p.pane, name: "Task board" });
      }
      await this.watchLoop(cx);
    });
  }

  async close() {
    this.stopped = true;
    this.watch?.cancel();
  }

  // ---------- файли ----------

  path(id) {
    return `${this.tasksDir}/${id}.md`;
  }

  // The path as the person's system writes it (backslashes on Windows): what agents get.
  displayPath(id) {
    const p = this.path(id);
    return /^[A-Za-z]:/.test(p) || p.includes("\\") ? p.replace(/\//g, "\\") : p;
  }

  // The board used to keep everything in board/tasks.json: turn each task into its own file once.
  async migrate() {
    const old = `${this.dir}/tasks.json`;
    const text = await readTextFile(old);
    if (text == null) return;
    let list;
    try {
      const data = JSON.parse(text);
      list = Array.isArray(data) ? data : data?.tasks;
    } catch {
      return; // зламаний старий файл не чіпаємо
    }
    if (!Array.isArray(list)) return;
    for (const x of list) {
      if (!x || typeof x.text !== "string" || !x.text.trim()) continue;
      const id = typeof x.id === "string" && /^[A-Za-z0-9_-]+$/.test(x.id) ? x.id : newId();
      if ((await readTextFile(this.path(id))) != null) continue;
      const task = {
        id,
        title: x.text,
        project: "",
        column: COLUMN_IDS.includes(x.column) ? x.column : "todo",
        created: typeof x.created === "number" ? x.created : Date.now(),
        description: "",
        extra: [],
      };
      await writeTextFile(this.path(id), serializeTask(task), null);
    }
    // Keep the old file as a backup, out of the board's way.
    const backup = `${old}.migrated`;
    await writeTextFile(backup, text, await readTextFile(backup));
    await fs.unlink(old);
  }

  // Reads every task file. Returns whether anything changed since the last read.
  async reload() {
    let names = [];
    try {
      if (await fs.exists(this.tasksDir)) names = await fs.readdir(this.tasksDir);
    } catch (e) {
      this.broken = `Couldn't read the task folder: ${e?.message ?? e}`;
      this.loaded = true;
      return true;
    }
    const raw = new Map();
    const tasks = [];
    for (const entry of names) {
      const m = /^([A-Za-z0-9_-]+)\.md$/.exec(String(entry).split(/[\\/]/).pop());
      if (!m) continue;
      let text;
      try { text = await readTextFile(this.path(m[1])); } catch { continue; }
      if (text == null) continue;
      raw.set(m[1], text);
      tasks.push(parseTask(m[1], text));
    }
    tasks.sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
    const changed = !this.loaded || this.broken != null || raw.size !== this.raw.size || [...raw].some(([k, v]) => this.raw.get(k) !== v);
    this.raw = raw;
    this.tasks = tasks;
    this.broken = null;
    this.loaded = true;
    if (this.open) this.syncDetail();
    return changed;
  }

  async watchLoop(cx) {
    for (;;) {
      if (this.stopped) return;
      let w;
      try {
        w = this.watch = watchFolder(this.dir);
      } catch {
        return this.pollFallback(cx);
      }
      // Стеження могли забрати й видати заново: перечитуємо, щоб нічого не пропустити.
      await this.refresh(cx);
      try {
        await w;
      } catch {
        return this.pollFallback(cx);
      }
      await this.refresh(cx);
    }
  }

  pollFallback(cx) {
    if (this.stopped) return;
    cx.timer.every(5000, (cx) => {
      cx.spawn(async (cx) => this.refresh(cx));
    });
  }

  async refresh(cx) {
    if (this.stopped || this.busy) return;
    if (await this.reload()) cx.notify();
  }

  // Read, change, write back — always on the file as it is now, so an agent's
  // edits made a moment ago aren't lost.
  async update(id, change) {
    for (let attempt = 0; ; attempt++) {
      const text = await readTextFile(this.path(id));
      if (text == null) throw new Error("the task file is gone");
      const task = parseTask(id, text);
      change(task);
      const next = serializeTask(task);
      if (next === text) return;
      try {
        await writeTextFile(this.path(id), next, text);
        return;
      } catch (e) {
        if (attempt >= 2) throw e;
      }
    }
  }

  // Runs a file change, then shows the files as they now are.
  act(cx, work) {
    this.busy = true;
    cx.spawn(async (cx) => {
      try {
        await work();
        this.notice = null;
      } catch (e) {
        this.notice = `Couldn't save: ${e?.message ?? e}`;
      }
      this.busy = false;
      await this.reload();
      cx.notify();
    });
  }

  // ---------- дії ----------

  // ---------- проєкти ----------

  // The shown space's name, as a project for new tasks ("~", the home folder, isn't one).
  spaceProject() {
    const name = oneLine(spaces().find((s) => s.active)?.name);
    return name && name !== "~" ? name : "";
  }

  // Projects the board knows: from its tasks, plus the chosen filter.
  projects() {
    const set = new Set(this.tasks.map((t) => t.project).filter(Boolean));
    if (this.filter) set.add(this.filter);
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  visible() {
    return this.filter == null ? this.tasks : this.tasks.filter((t) => t.project === this.filter);
  }

  setFilter(value, cx) {
    this.filter = value;
    try {
      if (value == null) localStorage.removeItem("filter");
      else localStorage.setItem("filter", JSON.stringify(value));
    } catch {}
    this.armed = null;
    cx.notify();
  }

  // ---------- дії над задачами ----------

  add(cx) {
    const title = oneLine(this.newInput.value());
    if (!title) return;
    this.newInput.set_value("");
    const project = this.filter != null ? this.filter : this.spaceProject();
    const task = { id: newId(), title, project, column: "todo", created: Date.now(), description: "", extra: [] };
    this.tasks.push(task);
    cx.notify();
    this.act(cx, async () => {
      await fs.mkdir(this.tasksDir, { recursive: true });
      await writeTextFile(this.path(task.id), serializeTask(task), null);
    });
  }

  setColumn(task, column, cx) {
    if (!COLUMN_IDS.includes(column) || task.column === column) return;
    task.column = column; // одразу на екрані; файл слідом
    cx.notify();
    this.act(cx, () => this.update(task.id, (t) => { t.column = column; }));
  }

  remove(task, cx) {
    this.armed = null;
    this.tasks = this.tasks.filter((t) => t.id !== task.id);
    if (this.open === task.id) { this.open = null; this.base = null; }
    cx.notify();
    this.act(cx, () => fs.unlink(this.path(task.id)));
  }

  // Only what the filter shows: clearing one project's Done keeps the others'.
  clearDone(cx) {
    this.armed = null;
    const gone = this.visible().filter((t) => t.column === "done");
    this.tasks = this.tasks.filter((t) => !gone.includes(t));
    cx.notify();
    this.act(cx, async () => { for (const t of gone) await fs.unlink(this.path(t.id)); });
  }

  // Destructive buttons ask with a second click (within 3 seconds).
  arm(key, cx) {
    this.armed = key;
    cx.timer.after(3000, (cx) => { if (this.armed === key) { this.armed = null; cx.notify(); } });
    cx.notify();
  }

  copyLink(task, cx) {
    cx.write_to_clipboard(`Herdr task: ${this.displayPath(task.id)}`);
    notify({
      title: "Task link copied",
      body: "Paste it to an agent: it reads the task and moves it to In progress when it starts.",
      level: "success",
      timeout: 3000,
    });
  }

  openDetail(task, cx) {
    this.open = task.id;
    this.base = { title: task.title, project: task.project, description: task.description };
    this.titleInput.set_value(task.title);
    this.projectInput.set_value(task.project);
    this.descInput.set_value(task.description);
    this.armed = null;
    this.notice = null;
    cx.notify();
  }

  closeDetail(cx) {
    this.saveDetail(cx);
    this.open = null;
    this.base = null;
    this.handle.focus();
    cx.notify();
  }

  // Saves only the fields the person changed, onto the file as it is now:
  // an agent's column change or notes made meanwhile stay.
  saveDetail(cx) {
    const id = this.open;
    if (!id || !this.base) return;
    const title = oneLine(this.titleInput.value());
    const project = oneLine(this.projectInput.value());
    const description = cleanText(this.descInput.value());
    const editedTitle = Boolean(title) && title !== this.base.title;
    const editedProject = project !== this.base.project;
    const editedDesc = description !== this.base.description;
    if (!editedTitle && !editedProject && !editedDesc) return;
    if (editedTitle) this.base.title = title;
    if (editedProject) this.base.project = project;
    if (editedDesc) this.base.description = description;
    const local = this.tasks.find((t) => t.id === id);
    if (local) {
      if (editedTitle) local.title = title;
      if (editedProject) local.project = project;
      if (editedDesc) local.description = description;
    }
    this.act(cx, () => this.update(id, (t) => {
      if (editedTitle) t.title = title;
      if (editedProject) t.project = project;
      if (editedDesc) t.description = description;
    }));
  }

  // Outside changes (an agent's notes) flow into the fields the person hasn't touched.
  syncDetail() {
    const task = this.tasks.find((t) => t.id === this.open);
    if (!task) {
      this.open = null;
      this.base = null;
      this.notice = "That task was deleted.";
      return;
    }
    if (task.title !== this.base.title && oneLine(this.titleInput.value()) === this.base.title) {
      this.titleInput.set_value(task.title);
      this.base.title = task.title;
    }
    if (task.project !== this.base.project && oneLine(this.projectInput.value()) === this.base.project) {
      this.projectInput.set_value(task.project);
      this.base.project = task.project;
    }
    if (task.description !== this.base.description && cleanText(this.descInput.value()) === this.base.description) {
      this.descInput.set_value(task.description);
      this.base.description = task.description;
    }
  }

  key(e, cx) {
    if (e.key === "escape" && this.open) {
      this.closeDetail(cx);
      cx.stop_propagation();
    }
  }

  // ---------- вигляд ----------

  iconButton(id, icon, t, hoverColor, action, tip) {
    return div().id(id).size(26).flex().flex_none().items_center().justify_center().rounded(6)
      .text_color(t.dim).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(hoverColor ?? t.foreground))
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(svg(`mods/board/${icon}.svg`).size(14));
  }

  pillButton(id, icon, label, t, action) {
    return h_flex().id(id).h(26).px(9).gap(5).flex_none().items_center().rounded(6)
      .border_1().border_color(t.border).text_size(12).text_color(t.muted).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(svg(`mods/board/${icon}.svg`).size(13))
      .child(label);
  }

  badge(text, t) {
    return div().flex_none().max_w(160).h(18).px(6).rounded(4).bg(t.hover).text_size(11).text_color(t.muted)
      .flex().items_center().child(div().min_w(0).truncate().child(text));
  }

  chip(id, label, count, on, t, action) {
    return h_flex().id(id).h(26).px(10).gap(6).flex_none().items_center().rounded(13).border_1()
      .border_color(on ? t.accent : t.border).when(on, (el) => el.bg(t.selected))
      .text_size(12).text_color(on ? t.foreground : t.muted).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(label)
      .when(count != null, (el) => el.child(div().text_color(t.dim).child(String(count))));
  }

  // "Project: All · agent-configs 3 · ... · No project": open tasks in each.
  filterRow(t) {
    const openIn = (p) => this.tasks.filter((x) => x.column !== "done" && (p == null || x.project === p)).length;
    const showNone = this.filter === "" || this.tasks.some((x) => !x.project);
    return h_flex().w_full().gap(6).flex_wrap().items_center().flex_none()
      .child(div().text_size(12).text_color(t.dim).child("Project:"))
      .child(this.chip("f-all", "All", openIn(null), this.filter == null, t, (cx) => this.setFilter(null, cx)))
      .children(this.projects().map((p) => this.chip(`f-p-${p}`, p, openIn(p), this.filter === p, t, (cx) => this.setFilter(p, cx))))
      .when(showNone, (el) => el.child(this.chip("f-none", "No project", openIn(""), this.filter === "", t, (cx) => this.setFilter("", cx))));
  }

  deleteButton(task, t, id) {
    if (this.armed !== `del-${task.id}`) {
      return this.iconButton(id, "x", t, t.blocked, (cx) => this.arm(`del-${task.id}`, cx), "Delete task");
    }
    return h_flex().id(id).h(26).px(8).gap(4).flex_none().items_center().rounded(6)
      .bg(t.blocked + "26").text_size(12).text_color(t.blocked).cursor_pointer()
      .on_click((_e, cx) => { cx.stop_propagation(); this.remove(task, cx); })
      .child(svg("mods/board/x.svg").size(13))
      .child("Delete?");
  }

  card(task, col, t) {
    const ci = COLUMN_IDS.indexOf(col.id);
    const done = col.id === "done";
    const preview = oneLine(task.description);
    const forward = col.id === "todo"
      ? this.pillButton(`fwd-${task.id}`, "chevron-right", "Start", t, (cx) => this.setColumn(task, "doing", cx))
      : col.id === "doing"
        ? this.pillButton(`fwd-${task.id}`, "check", "Done", t, (cx) => this.setColumn(task, "done", cx))
        : null;
    return v_flex().id(`card-${task.id}`).w_full().gap(6).p(10).rounded(8).bg(t.raised)
      .border_1().border_color(t.border).cursor_pointer()
      .hover((s) => s.border_color(t.accent))
      .on_click((_e, cx) => this.openDetail(task, cx))
      .child(div().w_full().whitespace_normal().text_size(13).font_medium()
        .text_color(done ? t.muted : t.foreground).when(done, (el) => el.line_through())
        .child(task.title))
      .when(Boolean(preview), (el) => el.child(div().w_full().truncate().text_size(12).text_color(t.dim)
        .child(preview.length > 160 ? `${preview.slice(0, 160)}…` : preview)))
      .child(h_flex().w_full().gap(4).items_center()
        .when(ci > 0, (el) => el.child(this.iconButton(`back-${task.id}`, "chevron-left", t, null, (cx) => this.setColumn(task, COLUMN_IDS[ci - 1], cx), "Move back")))
        .when(this.filter == null && Boolean(task.project), (el) => el.child(this.badge(task.project, t)))
        .child(div().flex_1())
        .child(this.iconButton(`copy-${task.id}`, "link", t, null, (cx) => this.copyLink(task, cx), "Copy task link for an agent"))
        .child(this.deleteButton(task, t, `del-${task.id}`))
        .when(forward != null, (el) => el.child(forward)));
  }

  column(col, t, narrow) {
    const items = this.visible().filter((x) => x.column === col.id);
    const cards = items.length
      ? items.map((task) => this.card(task, col, t))
      : [div().px(6).py(10).text_size(12).text_color(t.dim).child(col.empty)];
    const clearArmed = this.armed === "clear-done";
    const header = h_flex().w_full().h(28).gap(8).px(4).items_center().flex_none()
      .child(div().size(8).flex_none().rounded(4).bg(t[col.dot] ?? t.muted))
      .child(div().text_size(13).font_semibold().child(col.title))
      .child(div().text_size(12).text_color(t.dim).child(String(items.length)))
      .child(div().flex_1())
      .when(col.id === "done" && items.length > 0, (el) => el.child(
        h_flex().id("clear-done").h(24).px(8).items_center().rounded(6).text_size(12)
          .text_color(clearArmed ? t.blocked : t.dim).when(clearArmed, (el) => el.bg(t.blocked + "26"))
          .cursor_pointer().hover((s) => s.bg(t.hover).text_color(clearArmed ? t.blocked : t.foreground))
          .on_click((_e, cx) => (clearArmed ? this.clearDone(cx) : this.arm("clear-done", cx)))
          .child(clearArmed ? "Delete all done?" : "Clear")));
    const list = v_flex().w_full().gap(6).children(cards);
    const box = v_flex().gap(8).p(8).rounded(10).bg(t.chrome).border_1().border_color(t.border).min_w(0);
    return narrow
      ? box.w_full().child(header).child(list)
      : box.flex_1().flex_basis(0).min_h(0)
          .child(header)
          .child(v_flex().id(`col-${col.id}`).flex_1().min_h(0).overflow_y_scrollbar().child(list));
  }

  // One task, opened from its card: title, description, where it is.
  detail(task, t, narrow) {
    const status = h_flex().gap(4).flex_none().children(COLUMNS.map((c) => {
      const on = c.id === task.column;
      return h_flex().id(`set-${c.id}`).h(26).px(9).gap(6).flex_none().items_center().rounded(6)
        .border_1().border_color(on ? t.accent : t.border).when(on, (el) => el.bg(t.selected))
        .text_size(12).text_color(on ? t.foreground : t.muted).cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => this.setColumn(task, c.id, cx))
        .child(div().size(7).flex_none().rounded(4).bg(t[c.dot] ?? t.muted))
        .child(c.title);
    }));
    const top = h_flex().w_full().gap(8).items_center().flex_none()
      .child(this.pillButton("back", "chevron-left", "Board", t, (cx) => this.closeDetail(cx)))
      .child(div().flex_1())
      .when(!narrow, (el) => el.child(status))
      .child(this.iconButton("copy-open", "link", t, null, (cx) => this.copyLink(task, cx), "Copy task link for an agent"))
      .child(this.deleteButton(task, t, "del-open"));
    const label = (s) => div().flex_none().text_size(11.5).font_medium().text_color(t.dim).child(s);
    // Projects to pick with one click: the board's and the spaces' names.
    const current = oneLine(this.projectInput.value());
    const known = new Set(this.projects());
    for (const s of spaces()) if (oneLine(s.name) && s.name !== "~") known.add(oneLine(s.name));
    const picks = [...known].filter((p) => p !== current).sort((a, b) => a.localeCompare(b)).slice(0, 12);
    // The buttons stay on top; everything under them scrolls when it doesn't fit.
    const fields = v_flex().w_full().gap(8).pr(6).pb(4)
      .child(label("Title"))
      .child(Input.new(this.titleInput).w_full().h(36).px(10).flex_none().rounded(8).border_1()
        .border_color(this.titleFocused ? t.accent : t.input).bg(t.background).text_size(14).text_color(t.foreground))
      .child(label("Project"))
      .child(Input.new(this.projectInput).w_full().h(32).px(10).flex_none().rounded(8).border_1()
        .border_color(this.projectFocused ? t.accent : t.input).bg(t.background).text_size(13).text_color(t.foreground))
      .when(picks.length > 0, (el) => el.child(h_flex().w_full().gap(6).flex_wrap().flex_none()
        .children(picks.map((p) => this.chip(`pick-${p}`, p, null, false, t, (cx) => {
          this.projectInput.set_value(p);
          this.saveDetail(cx);
          cx.notify();
        })))))
      .child(label("Description"))
      // Grows with its text (see init), so a long description scrolls with the page.
      .child(Textarea.new(this.descInput).w_full().flex_none().px(10).py(8).rounded(8).border_1()
        .border_color(this.descFocused ? t.accent : t.input).bg(t.background).text_size(13).text_color(t.foreground))
      .child(h_flex().w_full().gap(10).flex_none().items_center().text_size(11).text_color(t.dim)
        .child(div().flex_1().min_w(0).truncate().child(this.displayPath(task.id)))
        .child(div().flex_none().child("Saved when you leave a field · Esc to go back")));
    return v_flex().id("detail").w_full().flex_1().min_h(0).gap(8)
      .child(top)
      .when(narrow, (el) => el.child(status))
      .child(v_flex().id("detail-scroll").w_full().flex_1().min_h(0).overflow_y_scrollbar().child(fields));
  }

  render() {
    const t = theme();
    const zoom = Number(settings()?.zoom) || 1;
    const narrow = this.width > 0 && this.width / zoom < NARROW;
    const open = this.visible().filter((x) => x.column !== "done").length;
    const shown = this.open ? this.tasks.find((x) => x.id === this.open) : null;
    const newProject = this.filter != null ? this.filter : this.spaceProject();

    const header = h_flex().w_full().gap(10).items_center().flex_none()
      .child(div().text_size(16).font_semibold().child("Task board"))
      .child(div().text_size(12).text_color(t.dim).child(this.loaded ? `${open} open` : "loading…"));

    const addRow = h_flex().w_full().gap(8).items_center().flex_none()
      .child(Input.new(this.newInput).flex_1().h(36).px(10).rounded(8).border_1()
        .border_color(this.newFocused ? t.accent : t.input).bg(t.background).text_size(13).text_color(t.foreground))
      // Which project a new task lands in.
      .when(Boolean(newProject), (el) => el.child(this.badge(newProject, t)))
      .child(h_flex().id("add").h(36).px(14).gap(6).flex_none().items_center().rounded(8)
        .bg(t.solid).text_color(t.solid_foreground).text_size(13).font_medium().cursor_pointer()
        .hover((s) => s.opacity(0.88))
        .on_click((_e, cx) => this.add(cx))
        .child(svg("mods/board/plus.svg").size(14))
        .child("Add"));

    const banner = (text, color) => div().w_full().flex_none().px(10).py(8).rounded(8).border_1().border_color(color)
      .text_size(12).text_color(color).whitespace_normal().child(text);

    const body = shown
      ? this.detail(shown, t, narrow)
      : narrow
        ? v_flex().id("board-scroll").w_full().flex_1().min_h(0).overflow_y_scrollbar()
            .child(v_flex().w_full().gap(12).children(COLUMNS.map((c) => this.column(c, t, narrow))))
        : div().flex().flex_row().w_full().gap(12).flex_1().min_h(0).children(COLUMNS.map((c) => this.column(c, t, narrow)));

    return v_flex().id("board-root").track_focus(this.handle).on_key_down((e, cx) => this.key(e, cx))
      .on_size_change((size, cx) => {
        if (Math.abs((size?.width ?? 0) - this.width) > 1) { this.width = size.width; cx.notify(); }
      })
      .size_full().p(14).gap(12).bg(t.background).text_color(t.foreground)
      .child(header)
      .when(!shown && (this.projects().length > 0 || this.filter != null), (el) => el.child(this.filterRow(t)))
      .when(!shown, (el) => el.child(addRow))
      .when(Boolean(this.broken), (el) => el.child(banner(this.broken, t.blocked)))
      .when(Boolean(this.notice) && !this.broken, (el) => el.child(banner(this.notice, t.muted)))
      .child(body);
  }
}
