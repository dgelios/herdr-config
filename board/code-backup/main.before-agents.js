// Task board: three columns (To do, In progress, Done), one board for all projects.
// Each task is its own Markdown file: ~/.config/herdr-app/board/tasks/<id>.md —
// a small header (title, project, column, created), then the description.
// The chips on top filter the board by project; new tasks get the chosen project
// (with "All": the shown space's name).
// Click a card to edit its title and description. The link icon copies the task's
// file path for an agent; the file itself tells the agent to set "column: doing"
// when it starts. Changes made outside the board (by agents) show up by themselves.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea } from "gpui-base";
import {
  theme, settings, panes, spaces, run, appHome, readTextFile, writeTextFile, watchFolder, checking, notify,
  openOverlay, closeOverlay, props, knownAgents, shared, setShared, pickFolder, agents, hc, exec, home,
} from "herdr";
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
  "to \"column: doing\" in the header above and save the file. Write your progress, findings and results " +
  "under the \"## Progress\" heading at the end of this file (add to what's there, don't remove it). " +
  "Don't change the task's description between this comment and that heading. Keep the header lines as they are. -->";
const NOTE_RE = /^\s*<!--\s*Herdr task board[\s\S]*?-->[ \t]*(?:\r?\n)?/;
// The line that starts the Progress section. The first progress heading in the body counts,
// in English or Ukrainian, with or without more words after it ("## Прогрес (Claude Code, …)").
const PROGRESS_HEADING = "## Progress";
const PROGRESS_RE = /^##[ \t]+(?:Progress|Прогрес)(?=[\s(:—-]|$)[^\r\n]*$/im;
const BARE_HEADING_RE = /^##[ \t]+(?:Progress|Прогрес)[ \t]*$/gim;

// Splits a task's body into its description and the Progress section under it.
function splitProgress(body) {
  const m = PROGRESS_RE.exec(body);
  if (!m) return { description: cleanText(body), progress: "" };
  // A heading with more words says who or when: it stays, as the first line of the progress.
  const heading = m[0].trim();
  const rest = body.slice(m.index + m[0].length);
  const kept = /^##[ \t]+(?:Progress|Прогрес)[ \t]*$/i.test(heading) ? rest : `${heading}\n${rest}`;
  return { description: cleanText(body.slice(0, m.index)), progress: cleanText(kept.replace(BARE_HEADING_RE, "")).replace(/\n{3,}/g, "\n\n") };
}

function newId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// File names say what's inside: <project>--<title>--<id>.md, Cyrillic spelled in Latin letters.
// The id at the end never changes: it's how the board (and an agent) finds a task.
const TRANSLIT = {
  а: "a", б: "b", в: "v", г: "h", ґ: "g", д: "d", е: "e", є: "ie", ж: "zh", з: "z", и: "y", і: "i", ї: "i",
  й: "i", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "kh",
  ц: "ts", ч: "ch", ш: "sh", щ: "shch", ь: "", ю: "iu", я: "ia", ы: "y", э: "e", ё: "io", ъ: "",
};

function slug(text, max) {
  const latin = [...String(text ?? "").toLowerCase()].map((c) => TRANSLIT[c] ?? c).join("");
  let s = latin.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  if (s.length > max) {
    s = s.slice(0, max);
    const cut = s.lastIndexOf("-");
    if (cut > max / 2) s = s.slice(0, cut);
    s = s.replace(/-+$/, "");
  }
  return s;
}

function fileNameOf(task) {
  return [slug(task.project, 24), slug(task.title, 40), task.id].filter(Boolean).join("--") + ".md";
}

// The id from a file name: the part after the last "--" (an older name is the id alone).
function idOf(name) {
  const m = /^(.*)\.md$/i.exec(name);
  if (!m) return null;
  const at = m[1].lastIndexOf("--");
  const id = at >= 0 ? m[1].slice(at + 2) : m[1];
  return /^[A-Za-z0-9_-]+$/.test(id) ? id : null;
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
  const { description, progress } = splitProgress(body.replace(NOTE_RE, ""));
  const created = Number(meta.created);
  return {
    id,
    title: oneLine(meta.title) || oneLine(description.split("\n")[0]) || "Untitled",
    project: oneLine(meta.project),
    column: COLUMN_ALIASES[oneLine(meta.column).toLowerCase()] ?? "todo",
    created: Number.isFinite(created) ? created : 0,
    description,
    progress,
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
  const progress = cleanText(task.progress);
  return `---\n${head.join("\n")}\n---\n${NOTE}\n\n${body ? body + "\n\n" : ""}${PROGRESS_HEADING}\n${progress ? `\n${progress}\n` : ""}`;
}

// The last agents each machine reported (shared with Herdr's + menu), shown at once while
// knownAgents() checks again.
const KNOWN = "new-menu.agents";

// The agent's icon from the app's program table: a one-color glyph or a picture.
function agentIcon(p, size, color) {
  if (!p?.icon) return div().w(size).flex_none();
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

// Projects added on the board (+ Project), with their folders: board/projects.json,
// { "projects": [ { "name": "agent-configs", "folder": "F:\\...\\agent-configs" } ] }.
function parseRegistry(text) {
  if (text == null || !text.trim()) return [];
  const data = JSON.parse(text); // a broken file throws: it isn't overwritten
  const list = Array.isArray(data) ? data : data?.projects;
  if (!Array.isArray(list)) return [];
  return list
    .filter((p) => p && oneLine(p.name))
    .map((p) => ({ name: oneLine(p.name), folder: typeof p.folder === "string" ? p.folder.trim() : "" }));
}
const serializeRegistry = (list) => JSON.stringify({ projects: list }, null, 2) + "\n";
const sameFolder = (a, b) => {
  const norm = (f) => String(f ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
  return Boolean(norm(a)) && norm(a) === norm(b);
};
const baseName = (f) => String(f ?? "").split(/[\\/]/).filter(Boolean).pop() ?? "";

// A path as the person's system writes it (backslashes on Windows): what agents get.
const shownPath = (p) => (/^[A-Za-z]:/.test(p) || p.includes("\\") ? p.replace(/\//g, "\\") : p);

// Agents whose command takes the first message as a plain argument, so Herdr's `task` works.
// Others don't (OpenCode reads it as a folder, and its --prompt only fills the input):
// they get the message typed in with `hc send` once they're up.
const TASK_AS_ARGUMENT = new Set(["claude", "codex"]);

// Agents left out of "Start with…" (the person doesn't want them offered).
const HIDDEN_AGENTS = new Set(["copilot"]);

// Agents whose model can be chosen at start, and how their models are listed.
const MODEL_AGENTS = new Set(["claude", "codex", "opencode", "antigravity"]);
const MODEL_LISTS = "board.model-lists"; // shared: the last list each agent gave
const LAST_MODEL = "board.last-model"; // shared: the model last picked per agent
// Claude Code's aliases always mean the latest model of each kind.
const CLAUDE_MODELS = [
  { group: "Anthropic", id: "fable", name: "Fable (latest)" },
  { group: "Anthropic", id: "opus", name: "Opus (latest)" },
  { group: "Anthropic", id: "sonnet", name: "Sonnet (latest)" },
  { group: "Anthropic", id: "haiku", name: "Haiku (latest)" },
];
const onWindows = () => /^[A-Za-z]:/.test(appHome());

// Runs a command line in the person's shell (npm's .cmd launchers need one on Windows).
const shell = (line) => (onWindows()
  ? exec("pwsh", ["-NoLogo", "-NoProfile", "-Command", line], { timeout: 90000 })
  : exec("sh", ["-lc", line], { timeout: 90000 }));

// [{ group, id, name }] for an agent, newest list from the agent itself.
async function loadModels(key) {
  if (key === "claude") return CLAUDE_MODELS;
  if (key === "codex") {
    // Codex keeps the list its picker shows in ~/.codex/models_cache.json.
    const data = JSON.parse((await readTextFile(`${home()}/.codex/models_cache.json`)) ?? "{}");
    return (data.models ?? [])
      .filter((m) => m && m.slug && m.visibility !== "hide")
      .map((m) => ({ group: "OpenAI", id: m.slug, name: m.display_name || m.slug }));
  }
  if (key === "antigravity") {
    const out = (await shell("agy models")).stdout;
    return out.split(/\r?\n/).map((line) => line.split("\t")).filter((p) => p.length >= 2 && p[0].trim())
      .map(([id, name]) => ({ group: "Google", id: id.trim(), name: name.trim() || id.trim() }));
  }
  if (key === "opencode") {
    // "provider/model" per line; grouped by provider.
    const out = (await shell("opencode models")).stdout;
    return out.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[^\s/]+\/\S+$/.test(l))
      .map((l) => ({ group: l.slice(0, l.indexOf("/")), id: l, name: l.slice(l.indexOf("/") + 1) }));
  }
  return [];
}

// The command that starts an agent with a model (no model: as the agent is set up).
function argvWithModel(agent, model) {
  const argv = agent.run ?? [agent.key];
  if (!model) return argv;
  if (agent.key === "claude" || agent.key === "antigravity") return [...argv, "--model", model];
  if (agent.key === "codex") return [...argv, "-m", model];
  if (agent.key === "opencode") {
    // OpenCode's window has no --model: a private server (--standalone) with an inline config does it
    // (the shared background server would keep its own model). Tested by hand.
    const config = JSON.stringify({ model }).replace(/'/g, "");
    return onWindows()
      ? ["pwsh", "-NoLogo", "-NoProfile", "-Command", `$env:OPENCODE_CONFIG_CONTENT='${config}'; ${argv.join(" ")} --standalone`]
      : ["sh", "-c", `OPENCODE_CONFIG_CONTENT='${config}' exec ${argv.join(" ")} --standalone`];
  }
  return argv;
}

// Checks ok() every 100 ms until it gives something, for up to ms.
async function waitUntil(cx, ok, ms) {
  for (let waited = 0; waited < ms; waited += 100) {
    const value = ok();
    if (value) return value;
    await cx.sleep(100);
  }
  return ok();
}

// What a new session gets as its first message.
const startMessage = (shownPath) => `Herdr task: ${shownPath} - read this file and do the task it describes.`;

export default class Board extends View {
  init(_props, cx) {
    // The same mod also draws the "Start with…" popup (props.startMenu): no files, no watching.
    if (props()?.startMenu) return this.initStartMenu(cx);
    this.dir = `${appHome()}/board`;
    this.tasksDir = `${this.dir}/tasks`;
    this.tasks = [];
    this.raw = new Map(); // id -> текст файлу, який ми бачили востаннє
    this.files = new Map(); // id -> назва файлу зараз
    this.projectsFile = `${this.dir}/projects.json`;
    this.registry = []; // проєкти, додані через "+ Project": { name, folder }
    this.registryRaw = null;
    this.registryBroken = null;
    this.newProject = null; // { folder }, поки людина підтверджує назву нового проєкту
    this.projectName = InputState.new({ placeholder: "Project name" });
    this.projectName.on("submit", (_e, cx) => this.confirmProject(cx));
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

    this.progressInput = TextareaState.new({ placeholder: "Agents write how the work goes here.", rows: 6 });
    this.progressInput.set_soft_wrap(true);
    this.progressInput.set_auto_grow(4, 1000);
    this.progressFocused = false;
    this.progressInput.on("focus", (_e, cx) => { this.progressFocused = true; cx.notify(); });
    this.progressInput.on("blur", (_e, cx) => { this.progressFocused = false; this.saveDetail(cx); cx.notify(); });

    this.descInput = TextareaState.new({ placeholder: "What to do: details, links, acceptance…", rows: 12 });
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
      // Tasks from before readable names (the file is just "<id>.md"): name them once.
      try {
        let renamed = false;
        for (const [id, name] of this.files) {
          if (name === `${id}.md`) { await this.rename(id, true); renamed = true; }
        }
        if (renamed) await this.reload();
      } catch (e) {
        this.notice = `Couldn't rename the task files: ${e?.message ?? e}`;
      }
      // Bring every task file to the current layout (agent note, "## Progress" section);
      // files already in it aren't touched.
      try {
        for (const id of [...this.files.keys()]) await this.update(id, () => {});
        await this.reload();
      } catch {}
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
    return `${this.tasksDir}/${this.files.get(id) ?? `${id}.md`}`;
  }

  // Gives a task's file the name its title and project call for. Only for tasks still
  // in To do: once an agent works on one, its path stays as the agent got it.
  async rename(id, always = false) {
    const from = this.files.get(id);
    if (!from) return;
    const text = await readTextFile(this.path(id));
    if (text == null) return;
    const task = parseTask(id, text);
    if (!always && task.column !== "todo") return;
    const to = fileNameOf(task);
    if (to === from || (await readTextFile(`${this.tasksDir}/${to}`)) != null) return;
    await writeTextFile(`${this.tasksDir}/${to}`, text, null);
    this.files.set(id, to);
    await fs.unlink(`${this.tasksDir}/${from}`);
  }

  // The path as the person's system writes it (backslashes on Windows): what agents get.
  displayPath(id) {
    return shownPath(this.path(id));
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
      if ((await readTextFile(`${this.tasksDir}/${id}.md`)) != null) continue;
      const task = {
        id,
        title: x.text,
        project: "",
        column: COLUMN_IDS.includes(x.column) ? x.column : "todo",
        created: typeof x.created === "number" ? x.created : Date.now(),
        description: "",
        progress: "",
        extra: [],
      };
      await writeTextFile(`${this.tasksDir}/${fileNameOf(task)}`, serializeTask(task), null);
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
    const files = new Map();
    const byId = new Map();
    for (const entry of names) {
      const name = String(entry).split(/[\\/]/).pop();
      const id = idOf(name);
      if (!id) continue;
      let text;
      try { text = await readTextFile(`${this.tasksDir}/${name}`); } catch { continue; }
      if (text == null) continue;
      const task = parseTask(id, text);
      // Two files with one id (a rename caught halfway): the one named as it should be wins.
      if (byId.has(id) && files.get(id) === fileNameOf(byId.get(id))) continue;
      raw.set(id, text);
      files.set(id, name);
      byId.set(id, task);
    }
    const tasks = [...byId.values()];
    tasks.sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
    let regText = null;
    try { regText = await readTextFile(this.projectsFile); } catch {}
    const changed = !this.loaded || this.broken != null || raw.size !== this.raw.size || regText !== this.registryRaw ||
      [...raw].some(([k, v]) => this.raw.get(k) !== v) || [...files].some(([k, v]) => this.files.get(k) !== v);
    this.registryRaw = regText;
    try {
      this.registry = parseRegistry(regText);
      this.registryBroken = null;
    } catch (e) {
      this.registryBroken = `board/projects.json is broken (${e?.message ?? e}); fix or delete it.`;
    }
    this.files = files;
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

  // Projects the board knows: added ones, the ones its tasks use, and the chosen filter.
  projects() {
    const set = new Set([...this.registry.map((p) => p.name), ...this.tasks.map((t) => t.project).filter(Boolean)]);
    if (this.filter) set.add(this.filter);
    return [...set].sort((a, b) => a.localeCompare(b));
  }

  entryFor(name) {
    const lower = oneLine(name).toLowerCase();
    return lower ? this.registry.find((p) => p.name.toLowerCase() === lower) ?? null : null;
  }

  // Read, change, write back board/projects.json, on the file as it is now.
  async updateRegistry(change) {
    for (let attempt = 0; ; attempt++) {
      const text = await readTextFile(this.projectsFile);
      const list = parseRegistry(text);
      change(list);
      const next = serializeRegistry(list);
      if (next === text) return;
      try {
        await writeTextFile(this.projectsFile, next, text);
        return;
      } catch (e) {
        if (attempt >= 2) throw e;
      }
    }
  }

  // "+ Project": the system's folder picker, then a name to confirm (the folder's own by default).
  // forTask: started from an opened task, which then gets the new project.
  pickProject(cx, forTask = null) {
    cx.spawn(async (cx) => {
      let folder = null;
      try { folder = await pickFolder({ prompt: "Choose the project's folder" }); } catch {}
      if (!folder) return;
      this.newProject = { folder, forTask };
      this.projectName.set_value(baseName(folder));
      this.projectName.focus();
      cx.notify();
    });
  }

  confirmProject(cx) {
    const pending = this.newProject;
    const typed = oneLine(this.projectName.value());
    if (!pending || !typed) return;
    this.newProject = null;
    // An existing project with that name gets the new folder.
    const name = this.entryFor(typed)?.name ?? typed;
    this.act(cx, () => this.updateRegistry((list) => {
      const at = list.findIndex((p) => p.name.toLowerCase() === name.toLowerCase());
      if (at >= 0) list[at].folder = pending.folder;
      else list.push({ name, folder: pending.folder });
    }));
    if (pending.forTask && this.open === pending.forTask) {
      // From an opened task: it goes into that project.
      this.projectInput.set_value(name);
      this.saveDetail(cx);
      cx.notify();
    } else this.setFilter(name, cx);
  }

  // A different folder for a project (adds it to the list if it was only a task label).
  changeFolder(name, cx) {
    cx.spawn(async (cx) => {
      let folder = null;
      try { folder = await pickFolder({ prompt: `Choose the folder of ${name}` }); } catch {}
      if (!folder) return;
      this.act(cx, () => this.updateRegistry((list) => {
        const at = list.findIndex((p) => p.name.toLowerCase() === name.toLowerCase());
        if (at >= 0) list[at].folder = folder;
        else list.push({ name, folder });
      }));
    });
  }

  // Takes a project off the list; its tasks stay, with their label.
  removeProject(name, cx) {
    this.armed = null;
    this.act(cx, () => this.updateRegistry((list) => {
      const at = list.findIndex((p) => p.name.toLowerCase() === name.toLowerCase());
      if (at >= 0) list.splice(at, 1);
    }));
    if (!this.tasks.some((t) => t.project === name)) this.setFilter(null, cx);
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
    const task = { id: newId(), title, project, column: "todo", created: Date.now(), description: "", progress: "", extra: [] };
    this.tasks.push(task);
    this.files.set(task.id, fileNameOf(task));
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

  // ---------- почати задачу агентом ----------

  // Where "Start with…" opens a session: an open space named like the task's project (the
  // shown one first), else one open in the project's saved folder, else a new space there.
  // Null when the task has no project or the board doesn't know its folder.
  startTarget(task) {
    const project = oneLine(task.project);
    if (!project) return null;
    const pick = (list) => list.find((s) => s.active) ?? list[0] ?? null;
    const named = pick(spaces().filter((s) => oneLine(s.name).toLowerCase() === project.toLowerCase()));
    if (named) return { space: named };
    const entry = this.entryFor(project);
    if (!entry?.folder) return null;
    const there = pick(spaces().filter((s) => !s.machine && sameFolder(s.folder, entry.folder)));
    if (there) return { space: there };
    return { create: { name: entry.name, folder: entry.folder } };
  }

  openStartMenu(task, target) {
    const space = target.space ?? null;
    const machine = space?.machine ?? null;
    const cached = (shared(KNOWN)?.[machine ?? ""] ?? []).filter((a) => a.installed).length;
    openOverlay({
      mod: "board",
      kind: "popup",
      width: 260,
      height: 44 + Math.max(2, cached) * 31,
      props: {
        startMenu: {
          id: task.id,
          title: task.title,
          file: this.path(task.id),
          space: space?.id ?? null,
          spaceName: space ? space.name : target.create.name,
          folder: space ? space.folder || null : target.create.folder,
          machine,
          create: !space,
        },
      },
    });
  }

  initStartMenu(cx) {
    // Second step: the chosen agent's models.
    if (props().startMenu.agent) return this.initModelMenu(cx);
    const where = props().startMenu.machine ?? "";
    this.choices = shared(KNOWN)?.[where] ?? [];
    cx.spawn(async (cx) => {
      try {
        this.choices = await knownAgents({ on: props().startMenu.machine });
        setShared(KNOWN, { ...shared(KNOWN), [where]: this.choices });
      } catch { this.failed = true; }
      cx.notify();
    });
  }

  // An agent picked: agents with models to choose from get a second popup, the rest start now.
  pickAgent(agent, cx) {
    if (!MODEL_AGENTS.has(agent.key)) return this.startWith(agent, null, cx);
    const { key, name, run: argv, icon, tint } = agent;
    openOverlay({
      mod: "board",
      kind: "popup",
      width: 340,
      height: 460,
      props: { startMenu: { ...props().startMenu, agent: { key, name, run: argv, icon, tint } } },
    });
    closeOverlay(props().overlay);
  }

  initModelMenu(cx) {
    const key = props().startMenu.agent.key;
    this.models = shared(MODEL_LISTS)?.[key] ?? (key === "claude" ? CLAUDE_MODELS : []);
    this.modelSearch = InputState.new({ placeholder: "Search models…" });
    this.modelSearch.on("change", (_e, cx) => cx.notify());
    this.modelSearch.on("submit", (_e, cx) => {
      const first = this.matchingModels()[0];
      if (first) this.chooseModel(first.id, cx);
    });
    this.modelSearch.focus();
    if (checking()) return;
    // The list can change (new models, new providers): refresh it, show the saved one meanwhile.
    cx.spawn(async (cx) => {
      try {
        const fresh = await loadModels(key);
        if (fresh.length) {
          this.models = fresh;
          setShared(MODEL_LISTS, { ...(shared(MODEL_LISTS) ?? {}), [key]: fresh });
        }
      } catch {
        this.modelsFailed = true;
      }
      this.modelsLoaded = true;
      cx.notify();
    });
  }

  matchingModels() {
    const words = oneLine(this.modelSearch?.value()).toLowerCase().split(" ").filter(Boolean);
    return (this.models ?? []).filter((m) => {
      const text = `${m.group} ${m.id} ${m.name}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }

  chooseModel(model, cx) {
    const agent = props().startMenu.agent;
    setShared(LAST_MODEL, { ...(shared(LAST_MODEL) ?? {}), [agent.key]: model ?? "" });
    this.startWith(agent, model, cx);
  }

  modelMenu(t) {
    const agent = props().startMenu.agent;
    const last = shared(LAST_MODEL)?.[agent.key] || null;
    const list = this.matchingModels();
    const searching = Boolean(oneLine(this.modelSearch?.value()));
    const row = (id, label, hint, model) => h_flex().id(id).h(28).px(8).gap(8).rounded(6).flex_none().items_center()
      .text_color(t.foreground).cursor_pointer().hover((el) => el.bg(t.hover))
      .on_click((_e, cx) => this.chooseModel(model, cx))
      .child(div().flex_1().min_w(0).truncate().child(label))
      .when(Boolean(hint), (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(hint)));
    const rows = [];
    if (!searching) {
      rows.push(row("model-default", "Default", "as the agent is set up", null));
      const lastModel = last && (this.models ?? []).find((m) => m.id === last);
      if (last) rows.push(row("model-last", lastModel?.name ?? last, "last used", last));
    }
    let group = null;
    for (const m of list) {
      if (m.group !== group) {
        group = m.group;
        rows.push(div().px(8).pt(8).pb(2).flex_none().text_size(11).font_medium().text_color(t.dim).child(group));
      }
      rows.push(row(`model-${m.group}-${m.id}`, m.name, m.name !== m.id ? m.id : null, m.id));
    }
    return v_flex().w_full().p(5).gap(4).bg(t.popover).text_size(12.8)
      .child(h_flex().px(8).pt(4).gap(8).items_center()
        .child(agentIcon(agent, 14, t.foreground))
        .child(div().flex_1().truncate().text_size(11).text_color(t.dim).child(`${agent.name}: which model?`)))
      .child(Input.new(this.modelSearch).w_full().h(30).px(8).rounded(6).border_1().border_color(t.input)
        .bg(t.background).text_size(12.5).text_color(t.foreground))
      .child(v_flex().id("model-list").w_full().max_h(370).overflow_y_scrollbar().children(rows))
      .when(list.length === 0, (el) => el.child(div().px(8).py(6).text_size(11.5).text_color(t.dim).whitespace_normal()
        .child(searching ? "No model matches." : this.modelsFailed ? "Couldn't get the model list; Default still works."
          : this.modelsLoaded ? "No models listed." : "Getting the model list…")));
  }

  // Opens a new tab in the project's space with the chosen agent (and model), hands it the
  // task, and moves the task to In progress.
  startWith(agent, model, cx) {
    if (this.starting) return;
    this.starting = model ? `Starting ${agent.name} (${model})…` : `Starting ${agent.name}…`;
    cx.notify();
    const m = props().startMenu;
    const overlay = props().overlay;
    cx.spawn(async (cx) => {
      // The file as it's named now (a title edited a moment ago may have renamed it).
      const dir = `${appHome()}/board/tasks`;
      let file = m.file;
      try {
        const name = (await fs.readdir(dir)).map((n) => String(n).split(/[\\/]/).pop()).find((n) => idOf(n) === m.id);
        if (name) file = `${dir}/${name}`;
      } catch {}
      // In progress first: from then on the file keeps the name the agent is given.
      for (let attempt = 0; attempt < 3; attempt++) {
        const text = await readTextFile(file);
        if (text == null) break;
        const task = parseTask(m.id, text);
        if (task.column === "doing") break;
        task.column = "doing";
        try {
          await writeTextFile(file, serializeTask(task), text);
          break;
        } catch {}
      }
      const tab = m.title.length > 30 ? `${m.title.slice(0, 30)}…` : m.title;
      const message = startMessage(shownPath(file));
      const direct = TASK_AS_ARGUMENT.has(agent.key);
      const extra = direct ? { task: message } : {};
      const before = new Set(panes().map((p) => p.terminal).filter(Boolean));
      const argv = argvWithModel(agent, model);
      // A project not open in Herdr yet: a new space in its folder, named like the project.
      if (m.create) run("space.new", { name: m.spaceName, folder: m.folder, tab, argv, ...extra, machine: "" });
      else run("tab.new", { space: m.space, ...(m.folder ? { folder: m.folder } : {}), name: tab, argv, ...extra });
      if (!direct) {
        // Typed in once the agent is up and says it's idle (Herdr's own send, Enter included).
        let sent = false;
        const terminal = await waitUntil(cx, () => panes().find((p) => p.terminal && !before.has(p.terminal))?.terminal, 10000);
        if (terminal && (await waitUntil(cx, () => agents().some((a) => a.address === terminal && a.status === "idle"), 60000))) {
          try { sent = (await hc(["send", terminal, message])).code === 0; } catch {}
        }
        if (!sent) {
          notify({
            title: `${agent.name} didn't get the task`,
            body: `Paste this to it: ${message}`,
            level: "warning",
            timeout: 20000,
          });
        }
      }
      // Closing the popup ends this copy's work, so it goes last.
      closeOverlay(overlay);
    });
  }

  startMenu(t) {
    const m = props().startMenu;
    const installed = (this.choices ?? []).filter((a) => a.installed && !HIDDEN_AGENTS.has(a.key));
    if (!this.starting && m.agent) return this.modelMenu(t);
    if (this.starting) {
      return v_flex().w_full().p(10).gap(4).bg(t.popover).text_size(12.8)
        .child(h_flex().gap(8).items_center()
          .child(svg("mods/workspace-chrome/spinner.svg").size(13).flex_none().text_color(t.working).spin(900))
          .child(div().child(this.starting)))
        .child(div().text_size(11).text_color(t.dim).whitespace_normal().child("The task is sent as soon as it's ready."));
    }
    return v_flex().w_full().p(5).bg(t.popover).text_size(12.8)
      .child(div().px(8).pt(4).pb(6).text_size(11).text_color(t.dim).truncate()
        .child(m.create ? `New space for ${m.spaceName}, with` : `Start in ${m.spaceName} with`))
      .children(installed.map((a) => h_flex().id(`start-${a.key ?? a.name}`).h(31).px(8).gap(9).rounded(7).flex_none()
        .items_center().text_color(t.foreground).cursor_pointer()
        .hover((el) => el.bg(t.hover))
        .on_click((_e, cx) => this.pickAgent(a, cx))
        .when(MODEL_AGENTS.has(a.key), (el) => el.child(svg("mods/board/chevron-right.svg").size(12).flex_none().text_color(t.dim)))
        .child(agentIcon(a, 14, t.foreground))
        .child(div().flex_1().truncate().child(a.name))))
      .when(installed.length === 0, (el) => el.child(div().px(8).py(6).text_size(11.5).text_color(t.dim)
        .child(this.failed ? "Could not check installed agents" : "Checking installed agents…")));
  }

  // The "Start with…" button; off while the board can't tell where the project lives.
  startButton(task, t) {
    const target = this.startTarget(task);
    const why = !oneLine(task.project)
      ? "Give the task a project first"
      : `No open space or saved folder for "${task.project}": set its folder with + Project`;
    return h_flex().id("start-with").h(26).px(10).gap(6).flex_none().items_center().rounded(6).text_size(12).font_medium()
      .when(Boolean(target), (el) => el.bg(t.solid).text_color(t.solid_foreground).cursor_pointer()
        .hover((s) => s.opacity(0.88))
        .tooltip(target?.create ? `Opens a new space in ${target.create.folder}` : `Opens a new tab in ${target?.space?.name ?? ""}`)
        .on_click((_e, cx) => { cx.stop_propagation(); this.saveDetail(cx); this.openStartMenu(task, target); }))
      .when(!target, (el) => el.bg(t.raised).text_color(t.dim).tooltip(why))
      .child("Start with…")
      .child(svg("mods/workspace-chrome/chevron-down.svg").size(12));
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
    this.base = { title: task.title, project: task.project, description: task.description, progress: task.progress };
    this.titleInput.set_value(task.title);
    this.projectInput.set_value(task.project);
    this.descInput.set_value(task.description);
    this.progressInput.set_value(task.progress);
    this.armed = null;
    this.notice = null;
    cx.notify();
  }

  closeDetail(cx) {
    this.saveDetail(cx);
    if (this.newProject?.forTask) this.newProject = null;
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
    const progress = cleanText(this.progressInput.value());
    const editedTitle = Boolean(title) && title !== this.base.title;
    const editedProject = project !== this.base.project;
    const editedDesc = description !== this.base.description;
    const editedProgress = progress !== this.base.progress;
    if (!editedTitle && !editedProject && !editedDesc && !editedProgress) return;
    if (editedTitle) this.base.title = title;
    if (editedProject) this.base.project = project;
    if (editedDesc) this.base.description = description;
    if (editedProgress) this.base.progress = progress;
    const local = this.tasks.find((t) => t.id === id);
    if (local) {
      if (editedTitle) local.title = title;
      if (editedProject) local.project = project;
      if (editedDesc) local.description = description;
      if (editedProgress) local.progress = progress;
    }
    this.act(cx, async () => {
      await this.update(id, (t) => {
        if (editedTitle) t.title = title;
        if (editedProject) t.project = project;
        if (editedDesc) t.description = description;
        if (editedProgress) t.progress = progress;
      });
      // A new title or project renames the file (only while the task is in To do).
      if (editedTitle || editedProject) await this.rename(id);
    });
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
    if (task.progress !== this.base.progress && cleanText(this.progressInput.value()) === this.base.progress) {
      this.progressInput.set_value(task.progress);
      this.base.progress = task.progress;
    }
  }

  key(e, cx) {
    // Esc closes the new-project form first (on the board or in an opened task).
    if (e.key === "escape" && this.newProject && (!this.open || this.newProject.forTask === this.open)) {
      this.newProject = null;
      cx.stop_propagation();
      cx.notify();
      return;
    }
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
      .when(showNone, (el) => el.child(this.chip("f-none", "No project", openIn(""), this.filter === "", t, (cx) => this.setFilter("", cx))))
      .child(this.chip("f-add", "+ Project", null, false, t, (cx) => this.pickProject(cx)));
  }

  // After "+ Project" picked a folder: confirm (or change) the name.
  newProjectRow(t) {
    return v_flex().w_full().gap(6).p(8).flex_none().rounded(8).border_1().border_color(t.accent)
      .child(h_flex().w_full().gap(6).items_center()
        .child(div().flex_none().text_size(12).font_medium().child("New project"))
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim).child(shownPath(this.newProject.folder))))
      .child(h_flex().w_full().gap(6).items_center()
        .child(Input.new(this.projectName).flex_1().min_w(0).h(30).px(8).rounded(6).border_1().border_color(t.input)
          .bg(t.background).text_size(13).text_color(t.foreground))
        .child(this.pillButton("project-add", "check", "Add", t, (cx) => this.confirmProject(cx)))
        .child(this.iconButton("project-cancel", "x", t, null, (cx) => { this.newProject = null; cx.notify(); }, "Cancel")));
  }

  // Under the filter, for the chosen project: its folder, and changing or removing it.
  projectInfo(t) {
    const name = this.filter;
    const entry = this.entryFor(name);
    const armed = this.armed === "remove-project";
    const link = (id, label, color, action) => div().id(id).flex_none().text_size(11.5).text_color(color).cursor_pointer()
      .hover((s) => s.text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(label);
    return h_flex().w_full().gap(10).items_center().flex_none()
      .child(svg("mods/workspace-chrome/folder.svg").size(12).flex_none().text_color(t.dim))
      .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim)
        .child(entry?.folder ? shownPath(entry.folder) : "No folder saved for this project"))
      .child(link("project-folder", entry?.folder ? "Change folder" : "Set folder", t.muted, (cx) => this.changeFolder(name, cx)))
      .when(Boolean(entry), (el) => el.child(link("project-remove", armed ? "Remove from the list?" : "Remove",
        armed ? t.blocked : t.dim, (cx) => (armed ? this.removeProject(entry.name, cx) : this.arm("remove-project", cx)))));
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
    const lastProgress = oneLine((task.progress ?? "").split("\n").filter((l) => l.trim()).pop() ?? "").replace(/^[-*]\s+/, "");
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
      // The latest progress line, so the board shows how the work goes.
      .when(Boolean(lastProgress), (el) => el.child(div().w_full().truncate().text_size(12).text_color(t.working)
        .child(`↳ ${lastProgress.length > 160 ? `${lastProgress.slice(0, 160)}…` : lastProgress}`)))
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
      .child(this.startButton(task, t))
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
      .child(h_flex().w_full().gap(6).flex_wrap().flex_none()
        .children(picks.map((p) => this.chip(`pick-${p}`, p, null, false, t, (cx) => {
          this.projectInput.set_value(p);
          this.saveDetail(cx);
          cx.notify();
        })))
        // A project that isn't on the board yet: pick its folder, and this task goes into it.
        .child(this.chip("pick-new", "+ New project", null, false, t, (cx) => this.pickProject(cx, task.id))))
      .when(this.newProject?.forTask === task.id, (el) => el.child(this.newProjectRow(t)))
      .child(label("Description"))
      // Grows with its text (see init), so a long description scrolls with the page.
      .child(Textarea.new(this.descInput).w_full().flex_none().px(10).py(8).rounded(8).border_1()
        .border_color(this.descFocused ? t.accent : t.input).bg(t.background).text_size(13).text_color(t.foreground))
      // Where agents report: kept apart from the description, updated live while they work.
      .child(label("Progress"))
      .child(Textarea.new(this.progressInput).w_full().flex_none().px(10).py(8).rounded(8).border_1()
        .border_color(this.progressFocused ? t.accent : t.input).bg(t.background).text_size(13).text_color(t.foreground))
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
    if (props()?.startMenu) return this.startMenu(t);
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
      .when(!shown, (el) => el.child(this.filterRow(t)))
      .when(!shown && Boolean(this.newProject), (el) => el.child(this.newProjectRow(t)))
      .when(!shown && !this.newProject && Boolean(this.filter), (el) => el.child(this.projectInfo(t)))
      .when(!shown, (el) => el.child(addRow))
      .when(Boolean(this.broken), (el) => el.child(banner(this.broken, t.blocked)))
      .when(Boolean(this.registryBroken) && !this.broken, (el) => el.child(banner(this.registryBroken, t.blocked)))
      .when(Boolean(this.notice) && !this.broken, (el) => el.child(banner(this.notice, t.muted)))
      .child(body);
  }
}
