// Task board: three columns (To do, In progress, Done), one board for all projects.
// Each task is its own Markdown file: ~/.config/herdr-app/board/tasks/<id>.md —
// a small header (title, project, column, created), then the description.
// The chips on top filter the board by project; new tasks get the chosen project
// (with "All": the shown space's name).
// Click a card to edit its title and description. Tasks remember the agent working on them
// ("agent: t17"), so cards show when it waits for the person, works or finished.
// The link icon copies the task's file path for an agent; the file itself tells the agent to set "column: doing"
// when it starts. Changes made outside the board (by agents) show up by themselves.
// An opened task shows its Progress as formatted Markdown (edited only after "Edit"); cards count
// its checkboxes ("5/7"), and in Review show the agent's closing "### Result" block.
// "Start with…" opens one window for the whole choice: who does it (a new session with one of the installed agents,
// or an agent already running: the same session), and for a new session its model and effort. It opens on the last
// choice, so Enter repeats it. A free running agent gets the task now, a busy one queues it ("queued: t17", sent by the
// board when its turn ends), and "+" on an agent's card gives it a new small task.
// Priority ("priority: high" / "low" / "none" in the header; no line: medium, the default): a colored pill on the card
// (a click opens a dropdown, P steps through), the same dropdown in the opened task; To do lists high, medium, none, low.
// A run: tick several To do cards (they show "Queue 1", "Queue 2"… in the order ticked), then "Run one by one with…":
// one agent gets the first, the rest wait in its queue. A queue moves only on a clear signal: the task before
// left In progress (the agent set "column: review" itself, or the person pressed Review). An agent that just
// stopped (a question, a pause) keeps its task in progress and the queue waits.
// "New task" from anywhere (Ctrl+Shift+A, the palette's "Task board: new task": `mod.open board`): the board opened bare as
// an overlay is a small dialog (title, project = the shown space's by default) that writes one new To do file.
// "Refine…": the start window again, but the agent only prepares the task (mods/board/refine.md): it rewrites the
// description into Goal / Steps / Done when / Needs from you, asks its questions (answered from the opened task), and may
// split it into subtasks ("parent: <id>", "3 of 5 subtasks" on the card). It first studies the task and what it touches
// ("refine: studying"), then writes the plan ("working"). The task stays in To do ("studying", "working", "ready",
// "approved"); the person approves the plan, then Start offers the session that made it.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex, InputState, Input, TextareaState, Textarea, TextView, ScrollHandle } from "gpui-base";
import {
  theme, settings, panes, spaces, run, appHome, readTextFile, writeTextFile, watchFolder, checking, notify,
  openOverlay, closeOverlay, props, knownAgents, shared, setShared, pickFolder, agents, hc, exec, home,
  terminals, window, nextCommand, focused,
} from "herdr";
import * as fs from "fs/promises";

const COLUMNS = [
  { id: "todo", title: "To do", dot: "muted", empty: "Empty. Add a task above." },
  { id: "doing", title: "In progress", dot: "working", empty: "Nothing in progress." },
  { id: "review", title: "Review", dot: "ansi5", empty: "Nothing to review. Finished work lands here." },
  { id: "done", title: "Done", dot: "done", empty: "Nothing finished yet." },
];
const COLUMN_IDS = COLUMNS.map((c) => c.id);
// What people (or agents) might write in the header instead of the exact ids.
const COLUMN_ALIASES = {
  "todo": "todo", "to do": "todo", "to-do": "todo",
  "doing": "doing", "in progress": "doing", "in_progress": "doing", "in-progress": "doing", "inprogress": "doing", "progress": "doing",
  "review": "review", "in review": "review", "in-review": "review", "in_review": "review", "to review": "review",
  "ready": "review", "ready for review": "review", "check": "review",
  "done": "done", "finished": "done",
};
const NARROW = 760; // вужче за це колонки стають одна під одною
// queued / queued_at: a task in To do waiting for a running agent (sent when it's free);
// started: when the board handed the task to an agent that was already running.
// session: the agent's own conversation ("claude:<id>", "codex:<id>"), when the board knows it, so
// Continue can resume it; past_agents: the terminals that worked on it before the current one.
// refine: the plan before the work ("studying": an agent studies the task and what it touches, "working": it
// writes the plan, "ready": it waits for the person,
// "approved": the person agreed); planner: the terminal making the plan (To do only);
// parent: the task this one is a part of (a subtask), by id.
const KNOWN_KEYS = ["title", "project", "column", "created", "priority", "agent", "queued", "queued_at", "started", "session", "past_agents",
  "refine", "planner", "parent"];
const SESSION_RE = /^(claude|codex):[A-Za-z0-9-]+$/;
// priority: high / medium / low / none. A task without the line is medium: the default, never written.
// "none" is a priority taken off on purpose. High is red, medium yellow, low light blue.
// To do lists high, medium, tasks with none, then low.
const PRIORITIES = [
  { id: "high", title: "High", icon: "prio-high" },
  { id: "medium", title: "Medium", icon: "prio-normal" },
  { id: "low", title: "Low", icon: "prio-low" },
];
const NO_PRIORITY = { id: "none", title: "No priority", icon: "prio-none" };
const DEFAULT_PRIORITY = "medium";
const PRIORITY_RANK = { high: 0, medium: 1, none: 2, low: 3 };
// The P key steps a card's priority through these: from the default, High is one press away.
const PRIORITY_CYCLE = { medium: "high", high: "low", low: "none", none: "medium" };
// What people (or agents) might write in the header instead of the exact words.
const PRIORITY_ALIASES = {
  high: "high", h: "high", hi: "high", urgent: "high", critical: "high", p1: "high", "високий": "high", "висока": "high", "терміново": "high",
  medium: "medium", normal: "medium", med: "medium", p2: "medium", "звичайний": "medium", "середній": "medium",
  none: "none", no: "none", "-": "none", "без": "none", "немає": "none",
  low: "low", l: "low", lo: "low", minor: "low", p3: "low", "низький": "low", "низька": "low",
};
// "high" | "medium" | "low" | "none"; a task that doesn't say is medium.
const priorityOf = (task) => (PRIORITY_RANK[task?.priority] != null ? task.priority : DEFAULT_PRIORITY);
const priorityDef = (id) => PRIORITIES.find((p) => p.id === id) ?? NO_PRIORITY;
// The person's colors: high red, medium yellowish, low light blue (the theme's terminal colors).
const priorityColor = (id, t) => (id === "high" ? t.ansi1 ?? t.blocked : id === "medium" ? t.ansi3 ?? t.working
  : id === "low" ? t.ansi6 ?? t.ansi4 ?? t.muted : t.muted);
const ADDRESS_RE = /^[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9_.-]+)?$/;
const ID_RE = /^[A-Za-z0-9_-]+$/;
// What people (or agents) might write for the plan's state.
const REFINE_ALIASES = {
  studying: "studying", analyzing: "studying", analysing: "studying", researching: "studying", investigating: "studying",
  exploring: "studying", reading: "studying",
  working: "working", planning: "working", refining: "working", started: "working",
  ready: "ready", done: "ready", "plan ready": "ready", review: "ready",
  approved: "approved", ok: "approved", accepted: "approved", yes: "approved",
};

// Written into every task file, right under the header: the instructions an agent sees.
const NOTE = "<!-- Herdr task board. Agent: as soon as you start working on this task, change \"column: todo\" " +
  "to \"column: doing\" in the header above, add the line \"agent: <the value of $HC_TERMINAL_ID>\" to it " +
  "(your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. " +
  "When you have finished the work, set \"column: review\": the person checks the result. Set \"column: done\" " +
  "only after the person has reviewed and accepted it (or tells you to). " +
  "Write your progress, findings and results " +
  "under the \"## Progress\" heading at the end of this file (add to what's there, don't remove it); " +
  "write steps as \"- [ ]\" / \"- [x]\" checkboxes (the card counts them). When you finish, end the Progress with " +
  "a short \"### Result\" block: 1-3 lines on what was done and a link to the result (a URL, or a file as " +
  "[name](<C:/path/to/file>)); the board's Review card shows that block. " +
  "Don't change the task's description between this comment and that heading. Keep the header lines as they are. " +
  "Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder " +
  "(header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->";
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

// "### Result" (also "## Result", "### Результат", "### Result (round 2)"): the short summary
// agents end their work with. The last one in the progress counts.
const RESULT_RE = /^(#{2,4})[ \t]+(?:Results?|Результати?|Підсумок)(?=[\s(:—-]|$)[^\n]*$/gim;
const HEADING_RE = /^(#{1,6})[ \t]/;

// The last Result block of a task's progress, without its heading ("" when there's none).
function resultOf(progress) {
  const text = String(progress ?? "");
  let last = null;
  RESULT_RE.lastIndex = 0;
  for (let m; (m = RESULT_RE.exec(text));) last = { at: m.index + m[0].length, level: m[1].length };
  if (!last) return "";
  const out = [];
  for (const line of text.slice(last.at).split("\n").slice(1)) {
    // It ends at the next heading of its level or above (a new round, a new section).
    const h = HEADING_RE.exec(line);
    if (h && h[1].length <= last.level) break;
    out.push(line);
  }
  return cleanText(out.join("\n"));
}

// A Result short enough for a card: its first lines (an agent may write more than asked).
function shortResult(md, max = 4) {
  const lines = md.split("\n");
  const kept = [];
  let filled = 0;
  for (const line of lines) {
    if (line.trim() && ++filled > max) return `${cleanText(kept.join("\n"))}\n\n…`;
    kept.push(line);
  }
  return md;
}

// Files a link opens with their app; others (scripts, programs) are only shown in their folder.
const DOC_EXT = /\.(?:md|markdown|txt|log|json|jsonl|csv|tsv|xlsx?|docx?|pptx?|odt|ods|pdf|png|jpe?g|gif|webp|bmp|svg|html?|xml|ya?ml|toml|diff|patch)$/i;

// Checkboxes in the progress ("- [x] step"): how many there are, how many are ticked.
function checkCount(progress) {
  const text = String(progress ?? "").replace(/^[ \t]*```[\s\S]*?^[ \t]*```/gm, "");
  let done = 0;
  let total = 0;
  for (const m of text.matchAll(/^[ \t]*(?:[-*+]|\d+[.)])[ \t]+\[([ xX])\]/gm)) {
    total++;
    if (m[1] !== " ") done++;
  }
  return { done, total };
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
    priority: PRIORITY_ALIASES[oneLine(meta.priority).toLowerCase()] ?? DEFAULT_PRIORITY,
    // The terminal working on it ("t17", "vps/t7"); empty while nobody does.
    agent: ADDRESS_RE.test(oneLine(meta.agent)) ? oneLine(meta.agent) : "",
    // The running agent it waits for (To do only), and since when.
    queued: ADDRESS_RE.test(oneLine(meta.queued)) ? oneLine(meta.queued) : "",
    queuedAt: Number(meta.queued_at) || 0,
    started: Number(meta.started) || 0,
    // The agent's conversation ("claude:<uuid>"), when known: Continue can resume it.
    session: SESSION_RE.test(oneLine(meta.session)) ? oneLine(meta.session) : "",
    // Who worked on it before the current agent, oldest first.
    pastAgents: oneLine(meta.past_agents).split(/[\s,]+/).filter((x) => x && ADDRESS_RE.test(x)),
    // Its plan: "" (none asked for), "studying", "working", "ready" or "approved"; and who makes it.
    refine: REFINE_ALIASES[oneLine(meta.refine).toLowerCase()] ?? "",
    planner: ADDRESS_RE.test(oneLine(meta.planner)) ? oneLine(meta.planner) : "",
    // A subtask: the id of the task it's a part of.
    parent: ID_RE.test(oneLine(meta.parent)) && oneLine(meta.parent) !== id ? oneLine(meta.parent) : "",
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
    ...(priorityOf(task) !== DEFAULT_PRIORITY ? [`priority: ${priorityOf(task)}`] : []),
    ...(oneLine(task.parent) ? [`parent: ${oneLine(task.parent)}`] : []),
    ...(task.refine ? [`refine: ${task.refine}`] : []),
    // The planner only means something while the task waits in To do.
    ...(task.column === "todo" && oneLine(task.planner) ? [`planner: ${oneLine(task.planner)}`] : []),
    ...(oneLine(task.agent) ? [`agent: ${oneLine(task.agent)}`] : []),
    ...(task.pastAgents?.length ? [`past_agents: ${task.pastAgents.join(", ")}`] : []),
    ...(oneLine(task.session) ? [`session: ${oneLine(task.session)}`] : []),
    // A queue only means something in To do: a task that moved on drops it.
    ...(task.column === "todo" && oneLine(task.queued) ? [`queued: ${oneLine(task.queued)}`, `queued_at: ${task.queuedAt || Date.now()}`] : []),
    // In To do only while a plan is being made: a planner that hasn't said anything yet isn't "gone".
    ...(task.started && (task.column !== "todo" || inPlanning(task)) ? [`started: ${task.started}`] : []),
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

/// Agents whose model and effort can be chosen at start, and how their models are listed.
const MODEL_AGENTS = new Set(["claude", "codex", "opencode", "antigravity"]);
const MODEL_LISTS = "board.model-lists"; // shared: the last list each agent gave
const LAST_MODEL = "board.last-model"; // shared: the model last picked per agent (before effort was added; read once)
// shared: { agent: "<key>", picks: { "<key>": { model, effort } } }: what the start window opens with.
const LAST_START = "board.last-start";
// shared, the same shape: what the start window opens with when it starts a planning agent (Refine).
const LAST_REFINE = "board.last-refine";
// The Claude model the Refine window starts on.
const REFINE_MODEL = "sonnet";

// Effort (how hard the model thinks), weakest first. Agents name the levels themselves; these are the usual ones.
const EFFORT_ORDER = ["none", "minimal", "low", "medium", "high", "xhigh", "max", "ultra"];
const sortEfforts = (list) => [...new Set(list)].sort((a, b) => {
  const rank = (e) => (EFFORT_ORDER.includes(e) ? EFFORT_ORDER.indexOf(e) : EFFORT_ORDER.length);
  return rank(a) - rank(b);
});
const effortName = (e) => (e === "xhigh" ? "XHigh" : e.charAt(0).toUpperCase() + e.slice(1));
// `claude --effort` and `agy --effort` take these (their --help).
const FLAG_EFFORTS = ["low", "medium", "high", "xhigh", "max"];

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

// "GPT-6 Sol" and "gpt-6-sol" are one name: no need to show the id beside it.
const sameName = (name, id) => !name || String(name).toLowerCase().replace(/[\s_-]+/g, "") === String(id).toLowerCase().replace(/[\s_-]+/g, "");

// Antigravity lists one model once per effort ("gemini-x-high  Gemini X (High)"): shown as one
// model with effort levels; `variants` says which listed id each level is.
const EFFORT_SUFFIX = /^(.+)-(minimal|low|medium|high|xhigh|max)$/i;
function groupByEffort(list) {
  const bases = new Map();
  for (const m of list) {
    const hit = EFFORT_SUFFIX.exec(m.id);
    if (!hit) continue;
    const g = bases.get(hit[1]) ?? { group: m.group, id: hit[1], name: m.name.replace(/\s*\([^)]*\)\s*$/, "") || hit[1], variants: {} };
    g.variants[hit[2].toLowerCase()] = m.id;
    bases.set(hit[1], g);
  }
  const out = [];
  const seen = new Set();
  for (const m of list) {
    const base = EFFORT_SUFFIX.exec(m.id)?.[1];
    const g = base ? bases.get(base) : null;
    // A lone "-max" may just be the model's name: only real families are folded.
    if (!g || Object.keys(g.variants).length < 2) { out.push(m); continue; }
    if (seen.has(base)) continue;
    seen.add(base);
    out.push({ ...g, efforts: sortEfforts(Object.keys(g.variants)), hint: sameName(g.name, g.id) ? null : g.id });
  }
  return out;
}

// OpenCode's models with the effort levels ("variants") each one has, from its server;
// the plain `opencode models` list (no levels) when that isn't available.
async function openCodeModels() {
  try {
    const data = JSON.parse((await shell("opencode api GET /api/model")).stdout);
    const list = (data?.data ?? []).filter((m) => m && m.id && m.providerID && m.enabled !== false);
    if (list.length) {
      const order = [...new Set(list.map((m) => m.providerID))];
      list.sort((x, y) => order.indexOf(x.providerID) - order.indexOf(y.providerID));
      return list.map((m) => ({
        group: m.providerID,
        id: `${m.providerID}/${m.id}`,
        name: m.name || m.id,
        hint: sameName(m.name, m.id) ? null : m.id,
        efforts: (m.variants ?? []).map((v) => v?.id).filter((v) => typeof v === "string" && /^[\w.-]+$/.test(v)),
      }));
    }
  } catch {}
  // "provider/model" per line; grouped by provider.
  const out = (await shell("opencode models")).stdout;
  return out.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^[^\s/]+\/\S+$/.test(l))
    .map((l) => ({ group: l.slice(0, l.indexOf("/")), id: l, name: l.slice(l.indexOf("/") + 1) }));
}

// [{ group, id, name, hint?, efforts?, variants?, usual? }] for an agent, newest list from the agent itself.
// `efforts`: the levels that model takes; `usual`: the level it uses when none is asked for.
async function loadModels(key) {
  if (key === "claude") return CLAUDE_MODELS;
  if (key === "codex") {
    // Codex keeps the list its picker shows in ~/.codex/models_cache.json.
    const data = JSON.parse((await readTextFile(`${home()}/.codex/models_cache.json`)) ?? "{}");
    return (data.models ?? [])
      .filter((m) => m && m.slug && m.visibility !== "hide")
      .map((m) => ({
        group: "OpenAI",
        id: m.slug,
        name: m.display_name || m.slug,
        hint: sameName(m.display_name, m.slug) ? null : m.slug,
        efforts: (m.supported_reasoning_levels ?? []).map((l) => (typeof l === "string" ? l : l?.effort))
          .filter((l) => typeof l === "string" && /^[\w.-]+$/.test(l)),
        usual: typeof m.default_reasoning_level === "string" ? m.default_reasoning_level : null,
      }));
  }
  if (key === "antigravity") {
    const out = (await shell("agy models")).stdout;
    return groupByEffort(out.split(/\r?\n/).map((line) => line.split("\t")).filter((p) => p.length >= 2 && p[0].trim())
      .map(([id, name]) => ({ group: "Google", id: id.trim(), name: name.trim() || id.trim() })));
  }
  if (key === "opencode") return openCodeModels();
  return [];
}

// What "Default" means on this computer, where the agent's own settings say it: { model, effort }.
async function loadUsual(key) {
  try {
    if (key === "claude") {
      const s = JSON.parse((await readTextFile(`${home()}/.claude/settings.json`)) ?? "{}");
      return { model: typeof s.model === "string" ? s.model : null, effort: typeof s.effortLevel === "string" ? s.effortLevel : null };
    }
    if (key === "codex") {
      // Top of config.toml only: after the first [section] the same names mean something else.
      const top = ((await readTextFile(`${home()}/.codex/config.toml`)) ?? "").split(/^\s*\[/m)[0];
      const value = (name) => new RegExp(`^\\s*${name}\\s*=\\s*["']([^"']+)["']`, "m").exec(top)?.[1] ?? null;
      return { model: value("model"), effort: value("model_reasoning_effort") };
    }
  } catch {}
  return { model: null, effort: null };
}

// The effort levels to offer for an agent and a model (`model` null: Default, the agent's own).
function effortsFor(key, model, models, usualModel) {
  if (key === "claude") return FLAG_EFFORTS;
  if (key === "codex") {
    // Default model: the levels of the model Codex is set up with, else the ones every model takes.
    const m = model ?? (models ?? []).find((x) => x.id === usualModel);
    if (m) return m.efforts ?? [];
    const lists = (models ?? []).map((x) => x.efforts ?? []).filter((l) => l.length);
    return lists.length ? lists[0].filter((e) => lists.every((l) => l.includes(e))) : [];
  }
  if (key === "antigravity") {
    if (model) return model.variants ? model.efforts : FLAG_EFFORTS;
    const all = sortEfforts((models ?? []).flatMap((x) => (x.variants ? x.efforts : [])));
    return all.length ? all : FLAG_EFFORTS;
  }
  // OpenCode sets effort per model: none without one.
  if (key === "opencode") return model?.efforts ?? [];
  return [];
}

// The command that starts an agent with a model and an effort (`model`: an entry of its list;
// null for either: as the agent is set up).
function argvFor(agent, model, effort) {
  const argv = agent.run ?? [agent.key];
  if (agent.key === "claude") return [...argv, ...(model ? ["--model", model.id] : []), ...(effort ? ["--effort", effort] : [])];
  // Bare value: Codex reads what isn't TOML as a plain string, and quotes don't survive every shell.
  if (agent.key === "codex") return [...argv, ...(model ? ["-m", model.id] : []), ...(effort ? ["-c", `model_reasoning_effort=${effort}`] : [])];
  if (agent.key === "antigravity") {
    // A listed id already says its effort; --model and --effort together cancel each other (tested).
    if (model?.variants) return [...argv, "--model", (effort && model.variants[effort]) || model.id];
    return [...argv, ...(model ? ["--model", model.id] : []), ...(effort ? ["--effort", effort] : [])];
  }
  if (agent.key === "opencode") {
    if (!model) return argv;
    // OpenCode's window has no --model: a private server (--standalone) with an inline config does it
    // (the shared background server would keep its own model). "#level" picks the effort. Tested by hand.
    const config = JSON.stringify({ model: effort ? `${model.id}#${effort}` : model.id }).replace(/'/g, "");
    return onWindows()
      ? ["pwsh", "-NoLogo", "-NoProfile", "-Command", `$env:OPENCODE_CONFIG_CONTENT='${config}'; ${argv.join(" ")} --standalone`]
      : ["sh", "-c", `OPENCODE_CONFIG_CONTENT='${config}' exec ${argv.join(" ")} --standalone`];
  }
  return argv;
}

// "Claude Code · Sonnet (latest) · High": a start choice in words.
const choiceText = (agentName, model, effort) => [agentName, model ? (model.name ?? model.id ?? model) : null, effort ? effortName(effort) : null]
  .filter(Boolean).join(" · ");

// What the start window opens on: the agent, model and effort started last time ("" when nothing yet).
function lastStartText() {
  const last = shared(LAST_START);
  if (!last?.agent) return "";
  const agent = Object.values(shared(KNOWN) ?? {}).flat().find((a) => a?.key === last.agent);
  const pick = last.picks?.[last.agent] ?? {};
  const model = pick.model ? (shared(MODEL_LISTS)?.[last.agent] ?? CLAUDE_MODELS).find((m) => m.id === pick.model) ?? pick.model : null;
  return choiceText(agent?.name ?? last.agent, model, pick.effort || null);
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

// What a new session gets as its first message. `queue`: more tasks wait behind this one, so the
// agent is told what moves the queue on. No quotes or semicolons: the text also travels as a
// command-line argument.
// `planned`: the task has a plan the person approved (or is a part of one): its steps and checks are the brief.
const startMessage = (shownPath, queue = false, planned = false) => `Herdr task: ${shownPath} - read this file and do the task it describes.` +
  (planned ? " Its plan is approved: follow its steps, and before you finish go through its list of checks that show it is done." : "") +
  (queue ? " It is one of a queue: the next task starts only after you set column: review in the header of this file, " +
    "so do that only when this task is completely finished. If you need an answer from the person first, ask and leave the column as it is." : "");

// ---------- the plan before the work: Refine ----------

// What a planning agent follows: mods/board/refine.md (the four sections, questions, subtasks).
const refineGuide = () => shownPath(`${appHome()}/mods/board/refine.md`);

// The first message of a planning agent. Its own prefix ("Herdr refine:", not "Herdr task:"), so
// agents' standing rules for board tasks (set column: doing…) and the board's own search for a
// task's conversation don't take it for the work itself. No quotes or semicolons (a command-line argument).
const refineMessage = (path, id) => `Herdr refine: ${path} - prepare this task, do not do it yet. Its id is ${id}. ` +
  `Read ${refineGuide()} and follow it: first study the task and what it touches (the project, its files, links), ` +
  "and only then turn it into a plan in its file, ask what you still need to know, and wait for the person to approve the plan.";

// The person's answer about a plan, typed into the planning agent's session.
const replyMessage = (path, text) => `The person answers about the plan of ${path}: ${text} ` +
  "(Update the plan in the task file as the refine instructions say, then set refine: ready again.)";

// Its plan is being made right now: the agent studies the task ("studying") or writes the plan ("working").
const making = (task) => task?.refine === "studying" || task?.refine === "working";

// A task whose plan is being made or waits for the person: in To do, nobody works on it yet,
// "refine: studying", "working" or "ready". Approved plans and tasks already started aren't.
const inPlanning = (task) => task?.column === "todo" && !task.agent && (making(task) || task.refine === "ready");

// The terminal making that plan ("" when none).
const planningAgent = (task) => (inPlanning(task) ? oneLine(task.planner) : "");

// Its plan is approved, or it's a part of one (subtasks come out of an approved plan).
const planned = (task) => task?.refine === "approved" || Boolean(task?.parent);

// The plan's last section (refine.md): questions for the person and what only they can give.
const NEEDS_RE = /^(#{1,6})[ \t]+(?:Needs from you|What I need from you|Що потрібно від мене|Що треба від мене)(?=[\s(:—-]|$)[^\n]*$/im;
const NOTHING_RE = /^(?:nothing|none|no|n\/a|—|–|-|нічого|немає|нема|ні)\.?$/i;

// The open questions of a plan: the "- [ ] …" lines under "Needs from you" (ticked ones are answered),
// and plain "- …" lines there, except "- Nothing" / "- Нічого". Sub-items (indented) don't count.
function planQuestions(description) {
  const text = cleanText(description);
  const m = NEEDS_RE.exec(text);
  if (!m) return [];
  const level = m[1].length;
  const out = [];
  for (const line of text.slice(m.index + m[0].length).split("\n").slice(1)) {
    const h = HEADING_RE.exec(line);
    if (h && h[1].length <= level) break;
    const item = /^ ?(?:[-*+]|\d+[.)])[ \t]+(?:\[([ xX])\][ \t]*)?(.*)$/.exec(line);
    if (!item || item[1] === "x" || item[1] === "X") continue;
    const q = oneLine(item[2]);
    // Shown as plain text on the card: a link as its text, no bold or code marks.
    if (q && !NOTHING_RE.test(q.replace(/[*_`]/g, ""))) {
      out.push(q.replace(/\[([^\]]*)\]\((?:<[^>]*>|[^)\s]*)\)/g, "$1").replace(/\*\*(.+?)\*\*/g, "$1").replace(/`([^`]+)`/g, "$1"));
    }
  }
  return out;
}

// What a card shows from a task's texts alone: worked out once per text, not on every draw (Herdr stops
// a draw after 50 ms, and these regexes over every card's description and progress took ~19 of them).
// Keyed by the task's id (its objects are new after every read of the folder); worked out again when its texts change.
const DERIVED = new Map();
function derived(task) {
  const d = DERIVED.get(task.id);
  if (d && d.description === task.description && d.progress === task.progress) return d;
  const progress = task.progress ?? "";
  const next = {
    description: task.description,
    progress: task.progress,
    preview: previewOf(task.description),
    lastProgress: oneLine(progress.split("\n").filter((l) => l.trim()).pop() ?? "")
      .replace(/^(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/, "").replace(/^#+\s+/, ""),
    result: resultOf(progress),
    count: checkCount(progress),
    questions: planQuestions(task.description),
  };
  if (DERIVED.size > 2000) DERIVED.clear(); // ids of deleted tasks don't pile up
  DERIVED.set(task.id, next);
  return next;
}

// A card's one-line preview: the description without its headings; for a plan only its Goal.
const GOAL_RE = /^(#{1,6})[ \t]+(?:Goal|Мета)(?=[\s(:—-]|$)[^\n]*$/im;
function previewOf(description) {
  let text = cleanText(description);
  const m = GOAL_RE.exec(text);
  if (m) {
    const lines = [];
    for (const line of text.slice(m.index + m[0].length).split("\n").slice(1)) {
      const h = HEADING_RE.exec(line);
      if (h && h[1].length <= m[1].length) break;
      lines.push(line);
    }
    if (lines.join("").trim()) text = lines.join("\n");
  }
  return oneLine(text.replace(/^[ \t]*#{1,6}[ \t]+[^\n]*$/gm, ""));
}

// A task someone already worked on: the new agent goes on from where the last one stopped.
const continueMessage = (shownPath, queue = false) => `Herdr task: ${shownPath} - continue this task. ` +
  "An earlier session worked on it and has ended. Read this file first, its Progress section says what is already done, " +
  "check the current state of the work, then go on from there." +
  (queue ? " It is one of a queue: the next task starts only after you set column: review in the header of this file, " +
    "so do that only when this task is completely finished. If you need an answer from the person first, ask and leave the column as it is." : "");

// The same conversation, resumed after its terminal ended.
const resumeMessage = (shownPath, queue = false) => `Herdr task: ${shownPath} - this conversation was cut off before the task was finished ` +
  "and has been resumed. Read the task file again, its Progress section first, check the current state of the work, then continue." +
  (queue ? " The next task in the queue starts only after you set column: review in the header of that file." : "");

// ---------- the agent's own conversation: found again, resumed ----------

// Where Claude Code keeps its conversations: one .jsonl file each, in a folder per working folder.
const claudeProjects = () => `${home()}/.claude/projects`;

// A conversation file's own id and the folder it started in. `kind`: "claude" | "codex".
function sessionStart(line, kind) {
  try {
    const o = JSON.parse(line);
    if (kind === "codex") return o.type === "session_meta" && o.payload?.id ? { session: o.payload.id, cwd: o.payload.cwd ?? null } : null;
    return o.cwd && o.sessionId ? { session: o.sessionId, cwd: o.cwd } : null;
  } catch { return null; }
}

// Was the task handed over in this conversation, as a message typed in (not a tool's output that
// merely shows the file)? Then the conversation's id, its folder and when the task came; else null.
function handedIn(text, id, kind) {
  const handed = new RegExp(`(^|\\n)[ \\t]*(?:<hc[^>]*>)?Herdr task: [^\\n]*--${id}\\.md`);
  let start = null;
  let at = null;
  for (const line of String(text ?? "").split("\n")) {
    if (!start && line.includes(kind === "codex" ? '"session_meta"' : '"cwd"')) start = sessionStart(line, kind);
    if (!line.includes(`--${id}.md`)) continue;
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    let texts = [];
    if (kind === "claude") {
      if (o.type !== "user" || o.isSidechain || o.isMeta) continue;
      const c = o.message?.content;
      texts = typeof c === "string" ? [c] : Array.isArray(c) ? c.filter((x) => x?.type === "text").map((x) => x.text) : [];
    } else {
      const m = o.payload;
      if (o.type !== "response_item" || m?.type !== "message" || m.role !== "user") continue;
      texts = (m.content ?? []).filter((x) => x?.type === "input_text").map((x) => x.text);
    }
    if (texts.some((x) => handed.test(String(x)))) at = Date.parse(o.timestamp) || 0;
  }
  return at != null && start ? { ...start, handed: at } : null;
}

// The conversation files that name the task, newest first (Windows: PowerShell does the search,
// in under a second over a few hundred files). Lines "<ms>\t<path>".
const findScript = (id, since) => [
  `$after = [DateTimeOffset]::FromUnixTimeMilliseconds(${Math.max(0, Math.floor(since))}).LocalDateTime`,
  `$roots = @("$HOME\\.claude\\projects", "$HOME\\.codex\\sessions") | Where-Object { Test-Path -LiteralPath $_ }`,
  "if (-not $roots) { return }",
  "Get-ChildItem -LiteralPath $roots -Recurse -Filter *.jsonl -File -ErrorAction SilentlyContinue |",
  "  Where-Object { $_.LastWriteTime -ge $after -and $_.FullName -notlike '*\\subagents\\*' } |",
  "  Sort-Object LastWriteTime -Descending |",
  `  Where-Object { Select-String -LiteralPath $_.FullName -SimpleMatch -Pattern '--${id}.md' -Quiet } |`,
  "  Select-Object -First 6 |",
  '  ForEach-Object { "{0}`t{1}" -f ([DateTimeOffset]$_.LastWriteTime).ToUnixTimeMilliseconds(), $_.FullName }',
].join("\n");

// The task's latest conversation that can be resumed: { agent: "claude" | "codex", session, cwd,
// handed, at }, or null (deleted, never handed over, or an agent whose conversations the board
// can't read). `task`: { id, session, created }.
async function findConversation(task) {
  // Started by the board: it gave Claude Code that conversation id. Is the file still there?
  const known = /^claude:(.+)$/.exec(task.session ?? "");
  if (known) {
    try {
      for (const entry of await fs.readdir(claudeProjects())) {
        const file = `${claudeProjects()}/${String(entry).split(/[\\/]/).pop()}/${known[1]}.jsonl`;
        if (!(await fs.exists(file))) continue;
        const text = await readTextFile(file);
        const first = String(text ?? "").split("\n").map((l) => (l.includes('"cwd"') ? sessionStart(l, "claude") : null)).find(Boolean);
        if (first) return { agent: "claude", session: known[1], cwd: first.cwd, handed: task.started || 0, at: 0 };
      }
    } catch {}
  }
  if (!onWindows() || !/^[a-z0-9]+$/.test(task.id ?? "")) return null;
  let r = null;
  try {
    r = await exec("pwsh", ["-NoLogo", "-NoProfile", "-Command", findScript(task.id, (task.created || 0) - 600000)], { timeout: 30000 });
  } catch { return null; }
  for (const line of String(r?.stdout ?? "").split(/\r?\n/)) {
    const [ms, file] = line.split("\t");
    if (!file) continue;
    const kind = /[\\/]\.codex[\\/]/.test(file) ? "codex" : "claude";
    let text = null;
    try { text = await readTextFile(file.trim()); } catch {}
    const hit = text && handedIn(text, task.id, kind);
    if (hit) return { agent: kind, session: hit.session, cwd: hit.cwd, handed: hit.handed, at: Number(ms) || 0 };
  }
  return null;
}

// The command that resumes a conversation (with a model and an effort, as argvFor).
function resumeArgv(agent, model, effort, session) {
  if (agent.key === "codex") {
    const run = agent.run ?? ["codex"];
    // Codex: `codex resume [--no-daemon] [options] <id> [prompt]`.
    return [run[0], "resume", ...run.slice(1), ...argvFor(agent, model, effort).slice(run.length), session];
  }
  return [...argvFor(agent, model, effort), "--resume", session];
}

// A new conversation id for Claude Code (`--session-id`): the board knows it from the start.
function newUuid() {
  const own = globalThis.crypto?.randomUUID?.();
  if (own) return own;
  const h = [...Array(32)].map(() => Math.floor(Math.random() * 16).toString(16));
  h[12] = "4";
  h[16] = (8 + Math.floor(Math.random() * 4)).toString(16);
  const x = h.join("");
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
}

// Has anyone worked on it before? Then a new agent continues it rather than starts it.
const workedOn = (task) => Boolean(task?.agent) || (task?.pastAgents?.length ?? 0) > 0;

// A new agent takes the task; the one before goes to past_agents, so who worked on it isn't lost.
function setAgent(t, address) {
  const before = oneLine(t.agent);
  if (before && before !== address) t.pastAgents = [...(t.pastAgents ?? []).filter((x) => x !== before && x !== address), before].slice(-10);
  t.agent = address;
}

// Nobody works on it now (back in To do): its agent becomes history.
function releaseAgent(t) {
  setAgent(t, "");
  t.started = 0;
}

// ---------- the same session: tasks for agents that already run ----------

// Free for a new task: its turn ended (looked at or not).
const isFree = (a) => a?.status === "idle" || a?.status === "done";

// Shells agents run inside (a name without ".exe", lower case).
const SHELLS = new Set(["pwsh", "powershell", "cmd", "bash", "zsh", "fish", "sh", "dash", "ksh", "tcsh", "csh", "nu", "elvish", "xonsh"]);

// Terminals whose agent has quit while the shell around it stayed open. Agents start as
// `pwsh -NoExit -Command "& 'claude' …"`, and when the agent ends, Herdr keeps its last status
// ("idle"), so the board would take it for a free agent and type tasks into PowerShell.
// The sign: the terminal's own first process, a shell, is back in front (herdr-core's
// `foreground`). While an agent runs a tool, its own process stays in front (checked:
// claude.exe, opencode.exe, agy.exe), so a shell in front with another pid isn't this.
function quitAddresses(all = terminals()) {
  const out = new Set();
  for (const x of all) {
    const fg = x.foreground;
    if (x.state !== "live" || !fg || fg.pid == null || fg.pid !== x.pid) continue;
    if (SHELLS.has(String(fg.name ?? "").toLowerCase().replace(/\.exe$/, ""))) out.add(x.address);
  }
  return out;
}

// Agents that really run: Herdr's list without the ones that quit back to their shell.
function liveAgents(quit = quitAddresses()) {
  return agents().filter((a) => !quit.has(a.address));
}

// Why an agent the board knew isn't there now, for toasts.
const goneBody = (address) => (quitAddresses().has(address)
  ? `The agent in ${address} has quit (its shell is still open). Start the task with a new session.`
  : `Its terminal (${address}) is closed.`);

// ---- agents' names exactly as the Agents list (mods/my-agents, grouped by space) shows them ----
// Keep in step with mods/my-agents/main.js: clean(), leadPanes(), title() and the labels in render().

// Drops what an agent puts before its title: a status glyph or spinner and the separator after
// it, and Codex's blinking "[ ! ] " / "[ . ] " mark (my-agents' clean()).
const cleanTitle = (s) => (s ?? "").replace(/^(?:\[ [!.] \] |[✋⏳]\uFE0F?(?=\s)|(?!(?:\p{Emoji}\uFE0F|[#*]\u20E3))[^\p{L}\p{N}\p{Ps}\p{Pi}\p{Emoji_Presentation}])+/u, "").trim();

// Each tab's lead pane: its first agent, else its first focused terminal, else its first terminal.
function leadPanes(all) {
  const leads = new Map();
  for (const p of all) {
    if (!p.terminal) continue;
    const current = leads.get(p.tab);
    if (!current || (!current.program?.agent && (p.program?.agent || (!current.focused && p.focused)))) leads.set(p.tab, p);
  }
  return leads;
}

// A tab's name, or its lead's own title when the tab isn't named (or is named after the program).
function tabTitle(tab, l) {
  const prog = l?.program?.name;
  const live = cleanTitle(l?.title);
  const path = /^[~/]|^[A-Za-z]:\\/.test((l?.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling = live && live !== (l?.terminal ?? l?.address) && live !== prog && !path && !live.includes("@") && live.toLowerCase() !== l?.program?.key;
  return (tab.name === prog || !tab.named) && telling ? live : tab.name;
}

// Every running agent's name as its row in the Agents list reads under its space's header.
function agentNames() {
  const all = terminals();
  const descendants = (addr) => all.filter((k) => k.parent === addr && k.state === "live")
    .flatMap((k) => [k, ...descendants(k.address)]);
  let list = agents();
  // A kept sub-agent shows under its parent there, named like a sub-agent row.
  const nested = new Map(list.flatMap((a) => descendants(a.address)).map((k) => [k.address, k]));
  const names = new Map();
  for (const a of list) {
    const k = nested.get(a.address);
    if (k && !a.pinned) names.set(a.address, k.name || k.template || k.program?.name || k.address);
  }
  list = list.filter((a) => a.pinned || !nested.has(a.address));
  const tabCounts = new Map();
  for (const a of list) tabCounts.set(a.tab, (tabCounts.get(a.tab) ?? 0) + 1);
  const leads = leadPanes(panes());
  const tabs = new Map(spaces().flatMap((s) => s.tabs).map((tab) => [tab.id, tab]));
  const labels = new Map(list.map((a) => {
    const tab = tabs.get(a.tab);
    const many = tabCounts.get(a.tab) > 1;
    return [a.address, tab ? tabTitle(many ? { ...tab, named: false } : tab, many ? a : leads.get(a.tab)) : (a.title || a.program?.name || "")];
  }));
  const numbered = (s) => /^\d+$/.test(s);
  const detail = new Map(list.map((a) => [a.address, numbered(labels.get(a.address)) ? null : labels.get(a.address)]));
  const seen = {};
  for (const a of list) { const k = `${a.space_name}\u0000${detail.get(a.address) ?? ""}`; seen[k] = (seen[k] ?? 0) + 1; }
  for (const a of list) {
    if (detail.get(a.address) == null && seen[`${a.space_name}\u0000`] > 1) detail.set(a.address, labels.get(a.address));
  }
  for (const a of list) {
    const label = labels.get(a.address);
    names.set(a.address, detail.get(a.address) ?? (numbered(label) ? a.program?.name || label : label));
  }
  return names;
}

// A running agent as people know it: its name in the Agents list. `names`: agentNames(), when
// the caller names several agents at once.
function agentLabel(a, names = agentNames()) {
  return names.get(a.address) || a.program?.name || a.app || a.address;
}

// What happens if a task goes to this agent now. `holding`: it has a board task in progress.
const handHint = (a, holding = false) => (!isFree(a) ? (a.status === "blocked" ? "queue · it waits for you" : "queue · after its turn")
  : holding ? "queue · after its task" : "send now");

// The agents that have a board task in progress (other than task `except`), read from the files:
// the popups that hand tasks over don't keep the board's list.
async function holdingAgents(except = null) {
  const held = new Set();
  const dir = `${appHome()}/board/tasks`;
  try {
    for (const entry of await fs.readdir(dir)) {
      const name = String(entry).split(/[\\/]/).pop();
      const id = idOf(name);
      if (!id || id === except) continue;
      let text = null;
      try { text = await readTextFile(`${dir}/${name}`); } catch {}
      if (text == null) continue;
      const task = parseTask(id, text);
      if (task.column === "doing" && task.agent) held.add(task.agent);
      // Making a plan right now: a new task waits until that's done.
      if (making(task) && planningAgent(task)) held.add(task.planner);
    }
  } catch {}
  return held;
}

// The task's file as it's named now (a title edited a moment ago may have renamed it).
async function taskFile(id, fallback) {
  const dir = `${appHome()}/board/tasks`;
  try {
    const name = (await fs.readdir(dir)).map((n) => String(n).split(/[\\/]/).pop()).find((n) => idOf(n) === id);
    if (name) return `${dir}/${name}`;
  } catch {}
  return fallback;
}

// Read, change, write back one task file, on the file as it is now (retried if it changed meanwhile).
// `change` returns false to leave the file alone. `create`: the task, when the file doesn't exist yet.
async function writeTask(file, id, change, create = null) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const text = await readTextFile(file);
    if (text == null && !create) return false;
    const task = text == null ? { ...create } : parseTask(id, text);
    if (change(task) === false) return false;
    try {
      await writeTextFile(file, serializeTask(task), text ?? null);
      return true;
    } catch {}
  }
  return false;
}

// Gives a task to an agent that already runs: typed into its session now when it's free,
// else into its queue (the board sends it when the agent's turn ends).
// "sent" | "queued" | "unsent" (the file says so, but typing it in failed) | "failed".
async function handOver(file, id, a, create = null, queue = false, cont = false) {
  // An agent that quit while the window was open: nothing goes to its shell.
  if (quitAddresses().has(a.address)) return "quit";
  // Now only when it's free and has nothing of the board unfinished: a task in progress with it
  // comes first (it may have stopped with a question), and so does the queue behind that task.
  const now = isFree(a) && !(await holdingAgents(id)).has(a.address);
  let plan = false;
  const ok = await writeTask(file, id, (t) => {
    plan = planned(t);
    t.queued = now ? "" : a.address;
    t.queuedAt = now ? 0 : Date.now();
    t.column = now ? "doing" : "todo";
    if (now) {
      setAgent(t, a.address);
      // Its conversation isn't known (it ran before the task came): Continue finds it later.
      t.session = "";
      t.started = Date.now();
    }
  }, create);
  if (!ok) return "failed";
  if (!now) return "queued";
  try {
    if ((await hc(["send", a.address, cont ? continueMessage(shownPath(file), queue) : startMessage(shownPath(file), queue, plan)])).code === 0) return "sent";
  } catch {}
  return "unsent";
}

// Puts tasks ([{ id, file }], in their order) at the end of an agent's queue. Only tasks still
// in To do: one started meanwhile is left alone. Returns how many went in.
async function queueBehind(list, address) {
  const base = Date.now();
  let count = 0;
  for (const [i, x] of list.entries()) {
    const file = await taskFile(x.id, x.file);
    const ok = await writeTask(file, x.id, (t) => {
      if (t.column !== "todo") return false;
      t.queued = address;
      t.queuedAt = base + i + 1;
    });
    if (ok) count++;
  }
  return count;
}

const QUEUE_RULE = "Each next task starts when the one before is marked finished (goes to Review). The board must be open somewhere.";

// The toast after a hand-over.
function handedNotice(outcome, a, file, queue = false, cont = false) {
  const who = `${agentLabel(a)} (${a.address})`;
  if (outcome === "sent") return { title: `Sent to ${who}`, body: "It works on it in the same session.", level: "success", timeout: 3500 };
  if (outcome === "queued") {
    return { title: `Queued for ${who}`, body: "The board sends it when the agent is free and its task in progress is marked finished (the board must be open somewhere).", level: "info", timeout: 5000 };
  }
  if (outcome === "quit") {
    return { title: `${who} has quit`, body: "Its shell is still open, but the agent isn't running, so it didn't get the task. Start it with a new session.", level: "warning", timeout: 8000 };
  }
  if (outcome === "unsent") {
    return { title: `${who} didn't get the task`, body: `Paste this to it: ${(cont ? continueMessage : startMessage)(shownPath(file), queue)}`, level: "warning", timeout: 20000 };
  }
  return { title: "Couldn't save the task", body: shownPath(file), level: "warning", timeout: 5000 };
}

// The toast after a run (several tasks for one agent) was handed over: `queued` of `more` went
// into the queue behind the first.
function runNotice(outcome, a, file, queued, more) {
  if (outcome === "failed" || outcome === "unsent" || outcome === "quit") return handedNotice(outcome, a, file, true);
  const who = `${agentLabel(a)} (${a.address})`;
  const missed = queued < more ? ` ${more - queued} changed meanwhile and stayed out.` : "";
  if (outcome === "sent") {
    return { title: `Run started: ${who} has the first task, ${queued} more in its queue`, body: QUEUE_RULE + missed, level: "success", timeout: 7000 };
  }
  return { title: `${queued + 1} tasks queued for ${who}`, body: QUEUE_RULE + missed, level: "info", timeout: 7000 };
}

// Is `path` that folder or inside it?
const insideFolder = (path, folder) => {
  const norm = (f) => String(f ?? "").replace(/\\/g, "/").replace(/\/+$/, "").toLowerCase();
  const p = norm(path);
  const f = norm(folder);
  return Boolean(p && f) && (p === f || p.startsWith(`${f}/`));
};

// The project a new task gets by default: the shown space's. A saved project named like the space,
// else the saved project whose folder the focused terminal (or the space) works in (the deepest one),
// else the space's own name ("~", the home folder, isn't a project).
function spaceDefaultProject(registry) {
  const s = spaces().find((x) => x.active);
  const name = oneLine(s?.name);
  const named = (registry ?? []).find((p) => p.name.toLowerCase() === name.toLowerCase());
  if (named) return named.name;
  if (s && !s.machine) {
    const f = focused();
    const cwd = (f?.space === s.id ? f?.cwd : null) || s.folder;
    const best = (registry ?? []).filter((p) => insideFolder(cwd, p.folder))
      .sort((x, y) => String(y.folder).length - String(x.folder).length)[0];
    if (best) return best.name;
  }
  return name && name !== "~" ? name : "";
}

// The "New task" dialog: the board opened bare as an overlay (`mod.open board`: the palette's
// "Task board: new task", Ctrl+Shift+A), or with props.newTask ({ title?, project? } filled in).
const isNewTaskDialog = (p) => Boolean(p) && (p.newTask != null ||
  (p.overlay != null && !p.startMenu && !p.quickTask && !p.priorityMenu && p.open == null));

// Does this running agent work on that project? Its space is named like the project, or it
// works in the project's saved folder (and not in another saved project nested deeper there).
function inProject(a, project, registry, cwds) {
  const lower = oneLine(project).toLowerCase();
  if (oneLine(a.space_name).toLowerCase() === lower) return true;
  const cwd = cwds.get(a.pane);
  const best = (registry ?? []).filter((p) => insideFolder(cwd, p.folder))
    .sort((x, y) => String(y.folder).length - String(x.folder).length)[0];
  return Boolean(best) && oneLine(best.name).toLowerCase() === lower;
}

// Running agents to offer for a task: only its project's (all of them when the task has no
// project), the ones in its space first, then free ones.
function agentChoices(spaceId, project, registry) {
  const cwds = new Map(panes().map((p) => [p.pane, p.cwd]));
  const any = !oneLine(project);
  const group = (a) => (spaceId && a.space === spaceId ? 0 : 1);
  const rank = (a) => (isFree(a) ? 0 : a.status === "working" ? 1 : 2);
  return liveAgents().filter((a) => a.pane && (any || inProject(a, project, registry, cwds)))
    .sort((x, y) => group(x) - group(y) || rank(x) - rank(y));
}

// ---------- агенти, що працюють над задачами ----------

// shared: { "<terminal address>": { id, title } } for tasks not done that know their agent.
// The tab bar counts the blocked ones from it, even while the board isn't open.
const LINKS = "board.links";
// shared: { space, until }: the board just sent the person to an agent in that space,
// so the tab bar keeps the board open there instead of restoring that space's own panel.
const FOLLOW = "board.follow";
// shared: how many tasks wait in Review (all projects), for the tab bar.
const REVIEW_COUNT = "board.review";
// shared: { "<task id>": "<when its agent stopped>" }: the "queue waits" toasts already shown,
// so several open boards say it once.
const HELD = "board.held";

// How a task's agent is doing, as the board shows it. `kind`:
// "you" (blocked: waits for the person), "review" (in Review: the person checks the result),
// "check" (its turn ended while the task is in
// progress), "working", "gone" (the agent quit or its terminal closed).
const STATE_TEXT = { you: "needs you", review: "finished · review it", check: "stopped · check it", working: "working", gone: "agent closed", lost: "agent closed" };
// shared: { "<terminal address>": true }: queues whose agent is gone, already told (once, by one board copy).
const LOST_QUEUES = "board.lost-queues";

// What a blocked agent asks: the lowest line on its screen that ends in a question
// (the rule herdr-layouts' Board uses).
function question(screen) {
  const lines = String(screen ?? "").split(/\r?\n/)
    .map((l) => l.replace(/^[\s│┃╭╰╮╯─━❯›>⎿⏺●•◆□☐✳*]+/u, "").replace(/[\s│┃]+$/u, "").trim())
    .reverse();
  const q = lines.find((l) => l.length >= 10 && /\p{L}/u.test(l) && /\?(\s|\)|$)/.test(l) && !l.startsWith("?") && !/shortcuts/i.test(l));
  return !q ? "" : q.length > 200 ? `${q.slice(0, 199)}…` : q;
}

// 6m, 1h 05m, 2d.
function dur(ms) {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h ${String(m % 60).padStart(2, "0")}m` : `${Math.floor(h / 24)}d`;
}

// Review's color (the theme's magenta): apart from Done's and the agents' colors.
const reviewColor = (t) => t.ansi5 ?? t.accent;
// In progress, nobody works on it (its agent is gone): red.
const lostColor = (t) => t.ansi1 ?? t.blocked;
// Needs the person: an agent waits for an answer, or a task lost its agent.
const needsYou = (kind) => kind === "you" || kind === "lost";

// A project's own color, the same everywhere, from the theme's terminal colors.
const PROJECT_COLORS = ["ansi4", "ansi2", "ansi5", "ansi6", "ansi3", "ansi1", "ansi12", "ansi10", "ansi13", "ansi14", "ansi11", "ansi9"];
function projectColor(name, t) {
  let h = 0;
  for (const ch of String(name ?? "").toLowerCase()) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return t[PROJECT_COLORS[h % PROJECT_COLORS.length]] ?? t.accent;
}

export default class Board extends View {
  init(_props, cx) {
    // The same mod also draws the "Start with…" window (props.startMenu): no files, no watching.
    if (props()?.startMenu) return this.initStartMenu(cx);
    // ...and the "New task for this agent" popup (props.quickTask).
    if (props()?.quickTask) return this.initQuickTask(cx);
    // ...and the priority dropdown (props.priorityMenu): a short list, nothing to prepare.
    if (props()?.priorityMenu) return;
    // ...and the "New task" dialog (opened bare: the palette, a key): no board, just one new file.
    if (isNewTaskDialog(props())) return this.initNewTask(cx);
    this.dir = `${appHome()}/board`;
    this.tasksDir = `${this.dir}/tasks`;
    this.tasks = [];
    this.raw = new Map(); // id -> текст файлу, який ми бачили востаннє
    this.files = new Map(); // id -> назва файлу зараз
    this.waiting = []; // змінені шляхи, що прийшли, поки дошка зберігала свою зміну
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

    // Agents on the cards.
    this.sel = null; // the card picked with the keyboard (j/k)
    this.focusMode = false; // Focus: everything but what needs the person fades
    this.reviewMode = false; // Review: only the Review column, every project's tasks in it
    this.asks = {}; // terminal address -> the question on its screen
    this.askSig = "";
    this.askedAt = 0;
    this.asking = false;
    this.linkTried = new Map(); // task id -> the agents already searched for its link
    this.linkedAt = 0;
    this.linking = false;
    this.seenWorking = new Set(); // tasks in progress whose agent the board saw working
    this.freeSince = new Map(); // agent address -> since when it's free (queued tasks wait 3 s of it)
    this.sentTo = new Map(); // agent address -> when this copy last sent it a queued task
    this.dispatching = false;
    this.picked = []; // To do tasks ticked for a run, in the order ticked ("Queue 1", "Queue 2"…)
    this.archivedKids = new Map(); // task id -> how many of its subtasks are in board/archive
    this.archiveCache = new Map(); // archived file name -> its parent's id ("" for none)
    this.heldSeen = new Map(); // task id -> the stop this copy already said "queue waits" about
    this.minute = Math.floor(Date.now() / 60000);
    if (!checking()) {
      cx.timer.every(2000, (cx) => this.tick(cx));
      // board.answer / board.focus / board.next / board.prev: from keys.json, the palette or herdr-app do.
      cx.spawn(async (cx) => {
        for (;;) {
          this.command(String(await nextCommand()).replace(/^board\./, ""), cx);
          cx.notify();
        }
      });
    }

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

    // An opened task shows its progress as formatted text; the field below shows only after "Edit".
    this.progressEditing = false;
    this.linkAt = 0; // when a link in a card was clicked: that click doesn't also open the card
    // Dragging a card to another column: { id, from, x, y, moved, over, blocked }. Nothing is written
    // until the button is let go over another column (see endDrag).
    this.drag = null;
    this.dragEndedAt = 0; // when a drag ended: the click that ends it doesn't also open the card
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
    // A plan (a refined task's description) reads as formatted text; the field shows after "Edit".
    this.descEditing = false;
    // The person's answer to a plan's questions, typed into the planning agent's session.
    this.replyInput = InputState.new({ placeholder: "Answer its questions or ask for changes… Enter sends it to the agent" });
    this.replyInput.on("submit", (_e, cx) => {
      const task = this.tasks.find((x) => x.id === this.open);
      if (task) this.sendReply(task, cx);
    });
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
      // Opened with props { open: "<task id>" }: that task, opened (a link straight to one task).
      const wanted = this.tasks.find((x) => x.id === props()?.open);
      if (wanted) {
        this.openDetail(wanted, cx);
        cx.notify();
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
    // A plan being made: its agent has the path too.
    if (!always && (task.column !== "todo" || inPlanning(task))) return;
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
    let regText = null;
    try { regText = await readTextFile(this.projectsFile); } catch {}
    const archived = await this.scanArchive();
    return this.adopt(raw, files, regText, byId) || archived;
  }

  // Archived subtasks still count for their task ("3 of 5 subtasks"): how many each task has in
  // board/archive. Each archived file is read once (archived tasks don't change).
  // Returns whether the counts changed.
  async scanArchive() {
    const dir = `${this.dir}/archive`;
    let names = [];
    try {
      if (await fs.exists(dir)) names = (await fs.readdir(dir)).map((n) => String(n).split(/[\\/]/).pop());
    } catch { return false; }
    const cache = this.archiveCache ?? new Map();
    const next = new Map();
    for (const name of names) {
      const id = idOf(name);
      if (!id) continue;
      let parent = cache.get(name);
      if (parent === undefined) {
        let text = null;
        try { text = await readTextFile(`${dir}/${name}`); } catch {}
        parent = text == null ? "" : parseTask(id, text).parent;
      }
      next.set(name, parent);
    }
    this.archiveCache = next;
    const counts = new Map();
    for (const p of next.values()) if (p) counts.set(p, (counts.get(p) ?? 0) + 1);
    const before = this.archivedKids ?? new Map();
    const changed = counts.size !== before.size || [...counts].some(([k, v]) => before.get(k) !== v);
    this.archivedKids = counts;
    return changed;
  }

  // What one watch batch changed, reading only what it names: a task file, projects.json, and
  // the task folder's list only when the batch names the folder alone.
  // A batch naming the board folder (the watch lost track: "refresh everything"), a path outside
  // it, or a file whose id another file already holds (a rename caught halfway) means
  // everything is read again. Returns whether anything changed.
  async applyPaths(paths) {
    const key = (p) => String(p).replace(/\\/g, "/").replace(/^\/\/\?\//, "").replace(/\/+$/, "").toLowerCase();
    const root = key(this.dir);
    const tasksKey = key(this.tasksDir);
    let all = !this.loaded || this.broken != null || !paths.length;
    let list = false;
    let registry = false;
    let archive = false;
    const archiveKey = `${root}/archive`;
    const names = new Set();
    for (const p of paths) {
      if (all) break;
      const k = key(p);
      if (k === root || !k.startsWith(`${root}/`)) all = true;
      else if (k === key(this.projectsFile)) registry = true;
      else if (k === tasksKey) list = true;
      else if (k.startsWith(`${tasksKey}/`) && !k.slice(tasksKey.length + 1).includes("/")) {
        names.add(String(p).replace(/\\/g, "/").replace(/\/+$/, "").split("/").pop());
      }
      else if (k === archiveKey || k.startsWith(`${archiveKey}/`)) archive = true; // only its subtask counts show
      // Anything else under board/ (a review, backups): not on the board.
    }
    if (all) return this.reload();
    const archived = archive ? await this.scanArchive() : false;
    // The folder is named with every file that came, went or was saved (Windows reports it
    // beside them): its list is read only when the batch names no file in it.
    if (list && !names.size) {
      let listed;
      try {
        listed = (await fs.readdir(this.tasksDir)).map((n) => String(n).split(/[\\/]/).pop());
      } catch {
        return this.reload(); // the folder itself went: as at start
      }
      const now = new Set(listed);
      const known = new Set(this.files.values());
      for (const n of listed) if (!known.has(n)) names.add(n);
      for (const n of known) if (!now.has(n)) names.add(n);
    }
    const read = [];
    for (const name of names) {
      const id = idOf(name);
      if (!id) continue;
      let text;
      try { text = await readTextFile(`${this.tasksDir}/${name}`); } catch { continue; }
      read.push([name, id, text]);
    }
    if (!read.length && !registry) return archived;
    let regText = this.registryRaw;
    if (registry) {
      regText = null;
      try { regText = await readTextFile(this.projectsFile); } catch {}
    }
    // Gone ones first: a rename within the batch frees the id before its new name takes it.
    read.sort((a, b) => (a[2] == null ? 0 : 1) - (b[2] == null ? 0 : 1));
    const raw = new Map(this.raw);
    const files = new Map(this.files);
    for (const [name, id, text] of read) {
      const cur = files.get(id);
      if (text == null) {
        if (cur === name) { files.delete(id); raw.delete(id); }
      } else if (cur != null && cur !== name) {
        return this.reload();
      } else {
        files.set(id, name);
        raw.set(id, text);
      }
    }
    return this.adopt(raw, files, regText) || archived;
  }

  // Shows what was read: the task texts and file names by id, projects.json's text (and the
  // tasks already parsed from those texts). Returns whether anything changed since last time.
  adopt(raw, files, regText, parsed = null) {
    const tasks = [...raw].map(([id, text]) => parsed?.get(id) ?? parseTask(id, text));
    tasks.sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
    // A subtask whose "parent:" holds its task's `created` number instead of its id (an agent's slip): still its part.
    const ids = new Set(tasks.map((t) => t.id));
    const byCreated = new Map(tasks.map((t) => [String(t.created), t.id]));
    for (const t of tasks) if (t.parent && !ids.has(t.parent) && byCreated.has(t.parent)) t.parent = byCreated.get(t.parent);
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
    this.publishLinks();
    return changed;
  }

  // ---------- агенти задач ----------

  publishLinks() {
    const links = {};
    for (const t of this.tasks) {
      const who = t.agent || planningAgent(t);
      if (who && t.column !== "done" && !links[who]) links[who] = { id: t.id, title: t.title };
    }
    if (JSON.stringify(links) !== JSON.stringify(shared(LINKS) ?? {})) setShared(LINKS, links);
    // The tab bar's Review count.
    const review = this.tasks.filter((t) => t.column === "review").length;
    if ((shared(REVIEW_COUNT) ?? 0) !== review) setShared(REVIEW_COUNT, review);
  }

  // Every task's agent as it is now: { address, kind, status, since, program, pane }, or none.
  // Built once per draw from Herdr's live lists.
  agentStates() {
    const tabs = new Map();
    for (const s of spaces()) for (const tab of s.tabs) tabs.set(tab.id, tab);
    // An agent that quit back to its shell counts as "exited", like one whose program ended.
    const all = terminals();
    const live = new Map(liveAgents(quitAddresses(all)).map((a) => [a.address, a]));
    const alive = new Set(all.map((x) => x.address));
    const out = new Map();
    // Which tasks each agent has in progress: one in Review while its agent works on another isn't "working".
    const doingBy = new Map();
    for (const t of this.tasks) if (t.column === "doing" && t.agent) doingBy.set(t.agent, [...(doingBy.get(t.agent) ?? []), t.id]);
    const paneOf = new Map();
    for (const p of panes()) if (p.terminal && !paneOf.has(p.terminal)) paneOf.set(p.terminal, p);
    for (const task of this.tasks) {
      // Its agent; for a task in To do whose plan is being made, the agent making it.
      const address = task.agent || planningAgent(task);
      if (!address) continue;
      const a = live.get(address);
      const pane = paneOf.get(address) ?? null;
      if (!a) {
        const status = alive.has(address) ? "exited" : "gone";
        // Just started: its shell runs, the agent hasn't said anything yet.
        if (status === "exited" && task.started && Date.now() - task.started < 90000) {
          out.set(task.id, { address, kind: "working", status: "starting", since: task.started, program: null, pane, pending: true });
          continue;
        }
        out.set(task.id, { address, kind: "gone", status, since: null, program: null, pane });
        continue;
      }
      const tab = tabs.get(a.tab);
      // Just handed to an agent that was free (its "done" is from the turn before): not started yet,
      // which isn't "stopped". Up to 2 minutes, until its tab changes state after the hand-over.
      const pending = Boolean(task.started) && (task.column === "doing" || !task.agent) && !["working", "blocked"].includes(a.status) &&
        (tab?.changed_at ?? 0) < task.started && Date.now() - task.started < 120000;
      const kind = a.status === "blocked" ? "you" : a.status === "working" || pending ? "working" : "check";
      const since = pending ? task.started : a.status === "working" ? tab?.working_since ?? null : tab?.changed_at ?? null;
      const elsewhere = (doingBy.get(a.address) ?? []).some((id) => id !== task.id);
      out.set(task.id, { address: a.address, kind, status: a.status, since, program: a.program, pane, pending, elsewhere });
    }
    return out;
  }

  // How a card shows: "you" / "review" / "check" / "working" / "gone" for tasks still open, else null.
  kindOf(task, states) {
    if (task.column === "done") return null;
    const plan = this.planKind(task, states);
    if (plan !== undefined) return plan;
    const s = states.get(task.id);
    // In Review the person is next, whatever the agent does (or with no agent at all).
    if (task.column === "review") {
      // Its agent is on another task of the board now: this one just waits for the person.
      if (s?.elsewhere) return "review";
      return s?.kind === "you" ? "you" : s?.kind === "working" ? "working" : "review";
    }
    if (!s) return null;
    // In progress, but its agent is gone (closed, or quit back to its shell): nobody works on it.
    if (task.column === "doing" && s.kind === "gone") return "lost";
    // An agent that ended its turn on a task nobody started isn't a result to check.
    if (s.kind === "check" && task.column !== "doing") return null;
    return s.kind;
  }

  // A task whose plan is being made (inPlanning): "working" while its planner works, "you" when the
  // planner waits for the person (blocked, or the plan has open questions), "plan" when the plan waits
  // to be approved (also when the planner is gone or stopped without saying it's ready).
  // Undefined for every other task.
  planKind(task, states) {
    if (!inPlanning(task)) return undefined;
    const s = states.get(task.id);
    if (s?.kind === "you" || s?.kind === "working") return s.kind;
    // Just started: its terminal isn't known yet (the board writes it a moment later).
    if (!s && making(task) && !task.planner && Date.now() - (task.started || 0) < 90000) return "working";
    if (s && s.kind !== "gone" && derived(task).questions.length) return "you";
    return "plan";
  }

  // Cards follow their agents: In progress -> Review when the agent ends its turn (Herdr's
  // "done", or "idle" after the board saw it working), Review -> In progress when it works on
  // it again (the person asked for changes). Done is only ever set by the person or the agent.
  autoMove(cx, states) {
    if (this.busy || checking()) return;
    const linked = new Map(); // address -> how many open tasks name it
    for (const t of this.tasks) if (t.agent && t.column !== "done") linked.set(t.agent, (linked.get(t.agent) ?? 0) + 1);
    // Agents with a queue behind their task: there the board never decides a task is finished.
    const queuedFor = new Set(this.tasks.filter((t) => t.column === "todo" && t.queued).map((t) => t.queued));
    const moves = [];
    for (const task of this.tasks) {
      const s = states.get(task.id);
      if (!s || s.kind === "gone" || s.pending) continue;
      if (task.column === "doing" && queuedFor.has(task.agent)) {
        // The next task must not start on a guess: only the agent's own "column: review" (or the
        // person's Review button) ends this one. A stop with a question keeps it here.
        if (s.status === "working") this.seenWorking.add(task.id);
      } else if (task.column === "doing") {
        // Handed to a running agent and its tab changed since: its turn on this task ended.
        const after = Boolean(task.started) && (s.since ?? 0) > task.started;
        if (s.status === "working") this.seenWorking.add(task.id);
        else if (s.status === "done" || (s.status === "idle" && (this.seenWorking.has(task.id) || after))) moves.push([task, "review"]);
      } else if (task.column === "review" && s.status === "working" && linked.get(s.address) === 1) {
        // Only when that agent has no other open task (it may be working on a new one).
        moves.push([task, "doing"]);
      }
    }
    if (!moves.length) return;
    for (const [task, column] of moves) {
      task.column = column;
      if (column === "review") this.seenWorking.delete(task.id);
      else this.seenWorking.add(task.id);
    }
    cx.notify();
    // Only if the file still says what the board saw: an agent or the person may have moved it meanwhile.
    this.act(cx, async () => {
      for (const [task, column] of moves) {
        const from = column === "review" ? "doing" : "review";
        await this.update(task.id, (t) => { if (t.column === from) t.column = column; });
      }
    });
  }

  // Every 2 s: questions of blocked agents, links for tasks that don't know their agent,
  // and a redraw when the minute changes (the "waiting 6m" timers).
  tick(cx) {
    if (this.stopped || !this.loaded) return;
    const states = this.agentStates();
    // Moving finished work to Review also while the window is hidden: that's when agents finish.
    this.autoMove(cx, states);
    // Queued tasks go to their agents when they're free: also while the window is hidden.
    this.dispatchQueue(cx);
    this.warnHeld(states);
    this.warnLostQueues();
    if (window() && window().visible === false) return;
    const blocked = [...new Set(this.tasks.filter((t) => this.kindOf(t, states) === "you").map((t) => states.get(t.id).address))].sort();
    const sig = blocked.join(" ");
    if (sig !== this.askSig || (blocked.length && Date.now() - this.askedAt > 6000)) this.readAsks(cx, blocked);
    this.askSig = sig;
    this.autoLink(cx);
    const minute = Math.floor(Date.now() / 60000);
    if (minute !== this.minute) {
      this.minute = minute;
      if (states.size) cx.notify();
    }
  }

  // An agent's queue, in the order its tasks go.
  queueOf(address) {
    return this.tasks.filter((t) => t.column === "todo" && t.queued === address)
      .sort((a, b) => (a.queuedAt || a.created) - (b.queuedAt || b.created) || a.id.localeCompare(b.id));
  }

  // A queue that stands still: its agent ended its turn (a question, a pause) without marking its
  // task finished. Said once per stop, by one board copy (shared HELD), with the sound of "needs you".
  warnHeld(states) {
    if (checking()) return;
    const now = Date.now();
    for (const task of this.tasks) {
      const s = task.column === "doing" && task.agent ? states.get(task.id) : null;
      const behind = s ? this.queueOf(task.agent).length : 0;
      // 5 s after the stop: the agent's last save of the file (its "column: review") has been read by then.
      if (!s || !behind || s.kind !== "check" || now - (s.since ?? 0) < 5000) {
        this.heldSeen.delete(task.id);
        continue;
      }
      const stop = String(s.since ?? 0);
      if (this.heldSeen.get(task.id) === stop) continue;
      this.heldSeen.set(task.id, stop);
      const said = shared(HELD) ?? {};
      if (said[task.id] === stop) continue;
      const open = new Set(this.tasks.filter((t) => t.column === "doing").map((t) => t.id));
      setShared(HELD, { ...Object.fromEntries(Object.entries(said).filter(([id]) => open.has(id))), [task.id]: stop });
      const a = agents().find((x) => x.address === task.agent);
      notify({
        title: `Queue waits: ${a ? agentLabel(a) : task.agent} stopped on “${task.title}”`,
        body: `It didn't mark the task finished, so ${behind} more behind it wait${behind === 1 ? "s" : ""}. Answer it, or press Review on the card if the task is done.`,
        level: "warning",
        timeout: 15000,
      });
    }
  }

  // Tasks queued for a running agent: the oldest one goes to it once it's free (its turn ended, for
  // 3 s) and nothing of the board is in progress with it. The file is changed only if it still says
  // "queued" for that agent, so two open boards never send the same task, nor two at once.
  dispatchQueue(cx) {
    if (this.dispatching || this.busy || checking()) return;
    const queued = this.tasks.filter((t) => t.column === "todo" && t.queued);
    if (!queued.length) return this.freeSince.clear();
    const live = new Map(liveAgents().map((a) => [a.address, a]));
    const now = Date.now();
    let pick = null;
    for (const address of new Set(queued.map((t) => t.queued))) {
      // Free: its turn ended, no board task in progress with it, no plan it's making now.
      const free = isFree(live.get(address)) && !this.tasks.some((t) => (t.column === "doing" && t.agent === address) ||
        (making(t) && planningAgent(t) === address));
      if (!free) { this.freeSince.delete(address); continue; }
      if (!this.freeSince.has(address)) this.freeSince.set(address, now);
      if (now - this.freeSince.get(address) < 3000 || now - (this.sentTo.get(address) ?? 0) < 15000) continue;
      pick = live.get(address);
      break;
    }
    if (!pick) return;
    this.dispatching = true;
    this.sentTo.set(pick.address, now);
    this.freeSince.delete(pick.address);
    cx.spawn(async (cx) => {
      try {
        // The files as they are now: another open board may have just sent one.
        await this.reload();
        if (this.tasks.some((t) => (t.column === "doing" && t.agent === pick.address) ||
          (making(t) && planningAgent(t) === pick.address))) return;
        const next = this.tasks.filter((t) => t.column === "todo" && t.queued === pick.address)
          .sort((a, b) => (a.queuedAt || a.created) - (b.queuedAt || b.created))[0];
        // It may have quit while the files were read.
        if (!next || quitAddresses().has(pick.address)) return;
        const file = this.path(next.id);
        const claimed = await writeTask(file, next.id, (t) => {
          if (t.column !== "todo" || t.queued !== pick.address) return false;
          t.column = "doing";
          setAgent(t, pick.address);
          t.queued = "";
          t.session = "";
          t.started = Date.now();
        });
        if (!claimed) return;
        let sent = false;
        const message = workedOn(next) ? continueMessage(shownPath(file), true) : startMessage(shownPath(file), true, planned(next));
        try { sent = (await hc(["send", pick.address, message])).code === 0; } catch {}
        if (sent) {
          notify({ title: `Sent to ${agentLabel(pick)} (${pick.address})`, body: next.title, level: "info", timeout: 4000 });
        } else {
          // Back into the queue; the person sees why.
          await writeTask(file, next.id, (t) => {
            if (t.agent !== pick.address || t.column !== "doing") return false;
            t.column = "todo";
            t.queued = pick.address;
            t.queuedAt = next.queuedAt || Date.now();
          });
          notify(handedNotice("unsent", pick, file, true, workedOn(next)));
        }
      } catch {} finally {
        this.dispatching = false;
        await this.reload();
        cx.notify();
      }
    });
  }

  unqueue(task, cx) {
    task.queued = "";
    cx.notify();
    this.act(cx, () => this.update(task.id, (t) => { t.queued = ""; }));
  }

  // Earlier (-1) or later (+1) in its agent's queue: the two tasks trade places.
  moveQueued(task, by, cx) {
    const address = task.queued;
    const line = this.queueOf(address);
    const i = line.findIndex((x) => x.id === task.id);
    const j = i + by;
    if (i < 0 || j < 0 || j >= line.length) return;
    // The same times dealt again in the new order (kept apart where two were equal).
    const times = line.map((x) => x.queuedAt || x.created).sort((x, y) => x - y);
    for (let k = 1; k < times.length; k++) if (times[k] <= times[k - 1]) times[k] = times[k - 1] + 1;
    [line[i], line[j]] = [line[j], line[i]];
    const plan = line.map((x, k) => [x.id, times[k]]);
    line.forEach((x, k) => { x.queuedAt = times[k]; });
    cx.notify();
    this.act(cx, async () => {
      for (const [id, at] of plan) {
        await this.update(id, (t) => { if (t.column === "todo" && t.queued === address) t.queuedAt = at; });
      }
    });
  }

  // ---------- a run: several tasks for one agent, one by one ----------

  // The tasks ticked for a run, in the order ticked: only ones still waiting in To do.
  pickedTasks() {
    return this.picked.map((id) => this.tasks.find((t) => t.id === id)).filter((t) => t && t.column === "todo" && !t.queued);
  }

  togglePick(task, cx) {
    const ids = this.pickedTasks().map((t) => t.id);
    this.picked = ids.includes(task.id) ? ids.filter((id) => id !== task.id) : [...ids, task.id];
    cx.notify();
  }

  // Why the picked tasks can't run (null: they can). One agent does them all, so they share a project.
  runBlock(list) {
    if (new Set(list.map((x) => oneLine(x.project).toLowerCase())).size > 1) return "Pick tasks of one project: one agent does them all";
    const first = list[0];
    if (this.startTarget(first) || agentChoices(null, first.project, this.registry).length > 0) return null;
    return !oneLine(first.project) ? "Give the tasks a project first"
      : `No agent of "${first.project}" runs, and no open space or saved folder for it: set its folder with + Project`;
  }

  // "Run one by one with…": the same list of agents as "Start with…", for the whole run.
  runPicked(cx) {
    const list = this.pickedTasks();
    if (!list.length) return; // silent: board.run reaches every shown board, picked from or not
    const why = this.runBlock(list);
    if (why) return notify({ title: "Can't run these", body: why, level: "warning", timeout: 5000 });
    this.openStartMenu(list[0], this.startTarget(list[0]), list.slice(1));
  }

  // Opens the "New task for this agent" popup: a small task for the same session.
  openQuickTask(task, address) {
    const a = liveAgents().find((x) => x.address === address);
    if (!a) return notify({ title: "That agent is gone", body: goneBody(address), level: "warning", timeout: 5000 });
    openOverlay({
      mod: "board",
      kind: "popup",
      width: 440,
      height: 150,
      props: { quickTask: { address, project: task?.project ?? "" } },
    });
  }

  readAsks(cx, addresses) {
    if (this.asking) return;
    this.asking = true;
    this.askedAt = Date.now();
    cx.spawn(async (cx) => {
      const next = {};
      for (const address of addresses) {
        let q = "";
        try {
          const r = await hc(["read", address, "--lines", "60"]);
          if (r.code === 0) q = question(r.stdout);
        } catch {}
        if (q) next[address] = q;
      }
      this.asking = false;
      if (JSON.stringify(next) !== JSON.stringify(this.asks)) {
        this.asks = next;
        cx.notify();
      }
    });
  }

  // A task in progress that doesn't say which agent has it (an agent that didn't write
  // "agent:", or one started before the board asked for it): look in the agents' screens and
  // history for the line that handed it over ("Herdr task: …<id>.md" typed in as a message)
  // and write that agent down. Only one agent may have it: an agent that merely showed the
  // file somewhere (in a tool's output) doesn't count, and with two candidates nothing is guessed.
  autoLink(cx) {
    if (this.linking || this.busy || Date.now() - this.linkedAt < 15000) return;
    const orphans = this.tasks.filter((t) => t.column === "doing" && !t.agent);
    if (!orphans.length) return;
    const live = agents().map((a) => a.address).sort();
    const todo = orphans.filter((t) => this.linkTried.get(t.id) !== live.join(" "));
    if (!todo.length) return;
    this.linking = true;
    this.linkedAt = Date.now();
    cx.spawn(async (cx) => {
      const found = new Map(); // task id -> the agents that got it
      for (const address of live) {
        let text = "";
        try {
          const r = await hc(["read", address, "--lines", "4000"]);
          if (r.code === 0) text = r.stdout;
        } catch {}
        for (const t of todo) {
          // A message line: only prompt marks before it, not a tool's output (⎿, numbers, quotes).
          const handed = new RegExp(`^[ \\t❯›>│┃]*Herdr task: .*--${t.id}\\.md`, "m");
          if (handed.test(text)) found.set(t.id, [...(found.get(t.id) ?? []), address]);
        }
      }
      for (const t of todo) this.linkTried.set(t.id, live.join(" "));
      let wrote = false;
      for (const [id, list] of found) {
        if (list.length !== 1) continue;
        const address = list[0];
        try {
          await this.update(id, (task) => { if (!task.agent) task.agent = address; });
          wrote = true;
        } catch {}
      }
      this.linking = false;
      if (wrote) {
        await this.reload();
        cx.notify();
      }
    });
  }

  // Shows the agent's terminal (its space and tab), keeping the board open beside it.
  goToAgent(task, cx) {
    const address = task.agent || planningAgent(task);
    if (!address) return;
    const pane = panes().find((p) => p.terminal === address);
    if (pane) {
      const space = spaces().find((s) => s.tabs.some((x) => x.id === pane.tab));
      if (space && !space.active) setShared(FOLLOW, { space: space.id, until: Date.now() + 4000 });
      run("pane.focus", { pane: pane.pane });
      return;
    }
    // A sub-agent without a pane of its own: a peek over the tab.
    if (terminals().some((x) => x.address === address)) {
      run("terminal.peek", { terminal: address });
      return;
    }
    notify({ title: "That agent is gone", body: `Its terminal (${address}) is closed.`, level: "warning", timeout: 4000 });
  }

  command(c, cx) {
    if (c === "answer") {
      // The agent that has waited for the person the longest.
      const states = this.agentStates();
      const first = this.sorted(this.tasks.filter((t) => this.kindOf(t, states) === "you"), states)[0];
      if (first) { this.sel = first.id; this.goToAgent(first, cx); }
      else notify({ title: "No agent waits for you", level: "info", timeout: 2500 });
    } else if (c === "focus") this.setFocusMode(!this.focusMode, cx);
    else if (c === "review") this.setReviewMode(!this.reviewMode, cx);
    else if (c === "next") this.moveSel(1, cx);
    else if (c === "prev") this.moveSel(-1, cx);
    else if (c === "pick") {
      // The card picked with j/k: in or out of the run.
      const task = this.tasks.find((x) => x.id === this.sel);
      if (task && task.column === "todo" && !task.queued) this.togglePick(task, cx);
    } else if (c === "run") this.runPicked(cx);
  }

  setReviewMode(on, cx) {
    this.reviewMode = on;
    if (on) {
      if (this.open) this.closeDetail(cx);
      const list = this.ordered(this.agentStates());
      if (!list.some((t) => t.id === this.sel)) this.sel = list[0]?.id ?? this.sel;
    }
    this.armed = null;
    this.handle.focus();
    cx.notify();
  }

  setFocusMode(on, cx) {
    this.focusMode = on;
    if (on) {
      const states = this.agentStates();
      const waiting = this.ordered(states).filter((t) => needsYou(this.kindOf(t, states)));
      if (!waiting.some((t) => t.id === this.sel)) this.sel = waiting[0]?.id ?? this.sel;
    }
    this.handle.focus();
    cx.notify();
  }

  // The cards in the order they show: column by column, top to bottom.
  ordered(states) {
    return COLUMN_IDS.flatMap((c) => this.columnTasks(c, states));
  }

  // A column's shown tasks in their order: sorted once per draw (the header, NEXT MOVE and the column share it).
  columnTasks(column, states) {
    return this.memo(`sorted:${column}`, () => this.sorted(this.shownTasks().filter((t) => t.column === column), states));
  }

  // Within a column: what needs the person first, then results to check, then the rest.
  // To do: the newest task on top (the person wants new tasks at the top of the list);
  // other columns keep the oldest first.
  sorted(list, states) {
    const rank = { you: 0, lost: 1, check: 2, review: 2, plan: 2, working: 3 };
    // Each task's rank and group once, not on every comparison.
    const ranks = new Map(list.map((x) => [x, rank[this.kindOf(x, states)] ?? 4]));
    const heads = new Map(list.map((x) => [x, this.groupHead(x)]));
    return list.slice().sort((a, b) => {
      const ka = ranks.get(a);
      const kb = ranks.get(b);
      if (ka !== kb) return ka - kb;
      // Waiting the longest first.
      if (ka === 0) return (states.get(a.id)?.since ?? 0) - (states.get(b.id)?.since ?? 0);
      if (a.column === "todo" && b.column === "todo") {
        // Queues on top, each in the order its tasks go; then by priority (high, normal, low),
        // the newest first within each.
        if (Boolean(a.queued) !== Boolean(b.queued)) return a.queued ? -1 : 1;
        if (a.queued) return a.queued.localeCompare(b.queued) || (a.queuedAt || a.created) - (b.queuedAt || b.created) || a.id.localeCompare(b.id);
        // A task and its subtasks stay together: the task where it belongs, its parts right under it in their order.
        const ha = heads.get(a);
        const hb = heads.get(b);
        if (ha !== hb) return PRIORITY_RANK[priorityOf(ha)] - PRIORITY_RANK[priorityOf(hb)] || hb.created - ha.created || hb.id.localeCompare(ha.id);
        if (a === ha || b === hb) return a === ha ? -1 : 1;
        return a.created - b.created || a.id.localeCompare(b.id);
      }
      return 0;
    });
  }

  // The task a To do card sorts with: its parent when that waits in To do too, else itself.
  groupHead(task) {
    if (!task.parent) return task;
    const parent = this.byId().get(task.parent);
    return parent && parent.column === "todo" && !parent.queued && !parent.parent ? parent : task;
  }

  byId() {
    return this.memo("by-id", () => new Map(this.tasks.map((t) => [t.id, t])));
  }

  // Each task's subtasks on the board, in their order (by `created`): parent id -> [tasks].
  kids() {
    return this.memo("kids", () => {
      const out = new Map();
      for (const t of this.tasks) if (t.parent) out.set(t.parent, [...(out.get(t.parent) ?? []), t]);
      for (const list of out.values()) list.sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
      return out;
    });
  }

  // "3 of 5 subtasks": done ones (archived ones count as done) out of all.
  subtaskCount(task) {
    const list = this.kids().get(task.id) ?? [];
    const archived = (this.archivedKids?.get(task.id) ?? 0) + (this.archivedKids?.get(String(task.created)) ?? 0);
    const by = (c) => list.filter((x) => x.column === c).length;
    return { done: by("done") + archived, total: list.length + archived, review: by("review"), doing: by("doing"), todo: by("todo") };
  }

  // j/k: the next or previous card (in Focus: the next one that needs the person).
  moveSel(by, cx) {
    const states = this.agentStates();
    let list = this.ordered(states);
    if (this.focusMode) list = list.filter((t) => needsYou(this.kindOf(t, states)));
    if (!list.length) return;
    const i = list.findIndex((t) => t.id === this.sel);
    this.sel = list[i < 0 ? 0 : Math.max(0, Math.min(list.length - 1, i + by))].id;
    cx.notify();
  }

  // One change shows by reading what changed, not the whole folder. The next watch starts
  // before the batch is read: the folder is never left without a waiting watch (an idle one may
  // be reclaimed, and what changed meanwhile would be lost), and what changes while the batch
  // is read comes in the next one. Only a new watch with nothing before it reads everything.
  async watchLoop(cx) {
    let w;
    try {
      w = this.watch = watchFolder(this.dir);
    } catch {
      return this.pollFallback(cx);
    }
    await this.refresh(cx);
    for (;;) {
      let paths;
      try {
        paths = await w;
      } catch {
        return this.pollFallback(cx);
      }
      if (this.stopped) return;
      try {
        w = this.watch = watchFolder(this.dir);
      } catch {
        await this.refresh(cx);
        return this.pollFallback(cx);
      }
      await this.refreshPaths(paths, cx);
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

  // A watch batch. While a change of the board's own is saved, it waits: act() reads it after.
  async refreshPaths(paths, cx) {
    if (this.stopped) return;
    if (this.busy) {
      for (const p of paths) this.waiting.push(p);
      // Too many to go one by one: as a batch naming the board folder, everything is read once.
      if (this.waiting.length > 500) this.waiting = [this.dir];
      return;
    }
    if (await this.applyPaths(paths)) cx.notify();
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
      // Changes reported while saving: the reload may have read those files just before them.
      if (this.waiting.length && !this.busy) await this.applyPaths(this.waiting.splice(0));
      cx.notify();
    });
  }

  // ---------- дії ----------

  // ---------- проєкти ----------

  // The shown space's project, for new tasks (the same default as the "New task" dialog).
  spaceProject() {
    return spaceDefaultProject(this.registry);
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

  // What the columns show: in Review mode everything waiting for review, whatever the project filter.
  shownTasks() {
    return this.reviewMode ? this.tasks.filter((t) => t.column === "review") : this.visible();
  }

  shownColumns() {
    return this.reviewMode ? COLUMNS.filter((c) => c.id === "review") : COLUMNS;
  }

  setFilter(value, cx) {
    this.filter = value;
    try {
      if (value == null) localStorage.removeItem("filter");
      else localStorage.setItem("filter", JSON.stringify(value));
    } catch {}
    this.armed = null;
    this.picked = []; // a run is picked from what's on screen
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
    // Back in To do: nobody works on it now, its agent becomes history (past_agents).
    if (column === "todo") releaseAgent(task);
    cx.notify();
    this.act(cx, () => this.update(task.id, (t) => {
      t.column = column;
      if (column === "todo") releaseAgent(t);
    }));
  }

  setPriority(task, priority, cx) {
    if (PRIORITY_RANK[priority] == null || priorityOf(task) === priority) return;
    task.priority = priority; // одразу на екрані; файл слідом
    cx.notify();
    this.act(cx, () => this.update(task.id, (t) => { t.priority = priority; }));
  }

  remove(task, cx) {
    this.armed = null;
    this.tasks = this.tasks.filter((t) => t.id !== task.id);
    if (this.open === task.id) { this.open = null; this.base = null; }
    cx.notify();
    this.act(cx, () => fs.unlink(this.path(task.id)));
  }

  // Archive: the file moves to board/archive/ (out of the board, not gone). Moving it back
  // into board/tasks/ brings the task back.
  async moveToArchive(id) {
    const from = this.path(id);
    const text = await readTextFile(from);
    if (text == null) return;
    const dir = `${this.dir}/archive`;
    await fs.mkdir(dir, { recursive: true });
    const to = `${dir}/${this.files.get(id) ?? `${id}.md`}`;
    await writeTextFile(to, text, await readTextFile(to));
    await fs.unlink(from);
  }

  archive(task, cx) {
    this.armed = null;
    this.tasks = this.tasks.filter((t) => t.id !== task.id);
    if (this.open === task.id) { this.open = null; this.base = null; }
    cx.notify();
    this.act(cx, () => this.moveToArchive(task.id));
  }

  // Only what the filter shows: archiving one project's Done keeps the others'.
  archiveDone(cx) {
    this.armed = null;
    const gone = this.visible().filter((t) => t.column === "done");
    this.tasks = this.tasks.filter((t) => !gone.includes(t));
    cx.notify();
    this.act(cx, async () => { for (const t of gone) await this.moveToArchive(t.id); });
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

  // "Start with…": one window for the whole choice. Who does it: a new session (when the board
  // knows where the project lives: `target`, else null) or an agent already running (the same
  // session); for a new session, its model and effort. `more`: the tasks that follow `task` in a
  // run; the chosen agent gets them one by one.
  // `refine`: the agent only makes a plan (Refine…). `planner`: the terminal that made the task's plan,
  // offered first (the same session knows the plan best).
  openStartMenu(task, target, more = [], cont = workedOn(task), { refine = false, planner = null } = {}) {
    const space = target?.space ?? null;
    const machine = space?.machine ?? null;
    openOverlay({
      mod: "board",
      kind: "dialog",
      modal: true, // a click beside it must not cut a start halfway; Esc and Cancel close it
      width: 800,
      height: 500,
      props: {
        startMenu: {
          id: task.id,
          title: task.title,
          project: task.project,
          file: this.path(task.id),
          space: space?.id ?? null,
          spaceName: space ? space.name : target?.create?.name ?? null,
          folder: space ? space.folder || null : target?.create?.folder ?? null,
          machine,
          create: Boolean(target?.create),
          canStart: Boolean(target),
          // The board's saved projects: the window tells which running agents work on this one.
          registry: this.registry,
          more: more.map((x) => ({ id: x.id, title: x.title, file: this.path(x.id) })),
          // Someone worked on it before: the new agent continues (and its own conversation may be resumed).
          cont: Boolean(cont),
          previous: task.agent || task.pastAgents?.[task.pastAgents.length - 1] || null,
          session: task.session ?? "",
          created: task.created ?? 0,
          started: task.started ?? 0,
          refine: Boolean(refine),
          planner: planner ?? (task.refine && task.column === "todo" ? task.planner || null : null),
        },
      },
    });
  }

  initStartMenu(cx) {
    const m = props().startMenu;
    const where = m.machine ?? "";
    this.handle = cx.focus_handle();
    this.choices = shared(KNOWN)?.[where] ?? [];
    this.holding = new Set(); // agents with a board task in progress: a new task waits behind it
    // Who gets the task: { kind: "new", key } | { kind: "running", address }. Null: the usual one (currentWho).
    this.who = null;
    // What each agent was started with last time: the window opens on it. Planning has its own memory
    // (a plan may be made with another model than the work).
    const last = (m.refine ? shared(LAST_REFINE) : null) ?? shared(LAST_START) ?? {};
    const old = shared(LAST_MODEL) ?? {};
    this.lastAgent = typeof last.agent === "string" ? last.agent : null;
    this.picks = {};
    for (const key of MODEL_AGENTS) {
      const p = last.picks?.[key];
      this.picks[key] = p ? { model: p.model || null, effort: p.effort || null } : { model: old[key] || null, effort: null };
    }
    // A plan is made with Sonnet unless picked otherwise in this window: it studies well enough, and costs less than Opus.
    if (m.refine && this.picks.claude) this.picks.claude.model = REFINE_MODEL;
    this.modelLists = { ...(shared(MODEL_LISTS) ?? {}) };
    if (!this.modelLists.claude?.length) this.modelLists.claude = CLAUDE_MODELS;
    this.listState = {}; // agent key -> "loading" | "ok" | "failed"
    this.usual = {}; // agent key -> { model, effort }: what Default means on this computer
    this.modelSearch = InputState.new({ placeholder: "Search models…" });
    this.modelSearch.on("change", (_e, cx) => cx.notify());
    this.modelSearch.on("submit", (_e, cx) => this.enter(cx));
    this.modelScroll = ScrollHandle.new();
    this.reveal = true; // bring the chosen model into view once its list shows
    this.takeKeyboard();
    // Continue: its earlier conversation, if it's still there (undefined while looking).
    this.conv = m.cont ? undefined : null;
    if (checking()) return;
    cx.spawn(async (cx) => {
      this.holding = await holdingAgents(m.id);
      cx.notify();
      const who = this.currentWho();
      if (who && who.kind !== "running") await this.loadLists(who.key, cx);
    });
    if (m.cont) {
      cx.spawn(async (cx) => {
        let conv = null;
        try { conv = await findConversation({ id: m.id, session: m.session, created: m.created, started: m.started }); } catch {}
        this.conv = conv;
        cx.notify();
        const who = this.currentWho();
        if (who && who.kind !== "running") await this.loadLists(who.key, cx);
      });
    }
    if (!m.canStart) return; // no new session offered: nothing to check
    cx.spawn(async (cx) => {
      try {
        this.choices = await knownAgents({ on: m.machine });
        setShared(KNOWN, { ...shared(KNOWN), [where]: this.choices });
      } catch { this.failed = true; }
      cx.notify();
      const who = this.currentWho();
      if (who && who.kind !== "running") await this.loadLists(who.key, cx);
    });
  }

  // A running agent picked in "Start with…": the task goes into its session (now, or queued).
  giveTo(a, cx) {
    if (this.starting) return;
    const m = props().startMenu;
    const overlay = props().overlay;
    const more = m.more ?? [];
    const now = isFree(a) && !this.holding?.has(a.address);
    this.starting = now ? `Sending to ${agentLabel(a)}…` : `Queuing for ${agentLabel(a)}…`;
    cx.notify();
    cx.spawn(async (cx) => {
      const file = await taskFile(m.id, m.file);
      const outcome = await handOver(file, m.id, a, null, more.length > 0, Boolean(m.cont));
      // A run: the rest wait behind the first, in the order they were picked.
      const queued = more.length && outcome !== "failed" && outcome !== "quit" ? await queueBehind(more, a.address) : 0;
      notify(more.length ? runNotice(outcome, a, file, queued, more.length) : handedNotice(outcome, a, file, false, Boolean(m.cont)));
      closeOverlay(overlay);
    });
  }

  // A free running agent picked to make the plan: the task stays in To do, the agent gets the refine message.
  giveRefine(a, cx) {
    if (this.starting) return;
    const m = props().startMenu;
    const overlay = props().overlay;
    this.starting = `Sending to ${agentLabel(a)}…`;
    cx.notify();
    cx.spawn(async (cx) => {
      const file = await taskFile(m.id, m.file);
      const message = refineMessage(shownPath(file), m.id);
      const quit = quitAddresses().has(a.address);
      const ok = !quit && await writeTask(file, m.id, (t) => {
        if (t.column !== "todo" || t.queued || t.agent) return false;
        t.refine = "studying";
        t.planner = a.address;
        t.started = Date.now();
      });
      let sent = false;
      if (ok) try { sent = (await hc(["send", a.address, message])).code === 0; } catch {}
      const who = `${agentLabel(a)} (${a.address})`;
      notify(quit ? handedNotice("quit", a, file)
        : !ok ? { title: "Couldn't hand the task over", body: "It isn't waiting in To do any more (started, queued or deleted).", level: "warning", timeout: 6000 }
          : sent ? { title: `${who} makes the plan`, body: "The task stays in To do. Its card shows the plan's questions, then Approve.", level: "success", timeout: 5000 }
            : { title: `${who} didn't get it`, body: `Paste this to it: ${message}`, level: "warning", timeout: 20000 });
      closeOverlay(overlay);
    });
  }

  // ---------- "New task for this agent": a small task for the same session ----------

  initQuickTask(cx) {
    this.quickInput = InputState.new({ placeholder: "What to do… Enter gives it to the agent" });
    this.quickInput.on("submit", (_e, cx) => this.submitQuickTask(cx));
    this.quickInput.on("change", (_e, cx) => cx.notify());
    this.quickInput.focus();
  }

  // Creates the task in the agent's project and hands it over: now when the agent is free, else queued.
  submitQuickTask(cx) {
    const text = oneLine(this.quickInput.value());
    const { address, project } = props().quickTask;
    const a = liveAgents().find((x) => x.address === address);
    if (!text || this.starting) return;
    if (!a) {
      notify({ title: "That agent is gone", body: goneBody(address), level: "warning", timeout: 5000 });
      return closeOverlay(props().overlay);
    }
    const overlay = props().overlay;
    this.starting = isFree(a) ? `Sending to ${agentLabel(a)}…` : `Queuing for ${agentLabel(a)}…`;
    cx.notify();
    // A long line: the start of it names the task, all of it is the description.
    const title = text.length > 80 ? `${text.slice(0, 77).trimEnd()}…` : text;
    const task = {
      id: newId(), title, project, column: "todo", created: Date.now(),
      description: text.length > 80 ? text : "", progress: "", extra: [],
    };
    cx.spawn(async (cx) => {
      const dir = `${appHome()}/board/tasks`;
      try { await fs.mkdir(dir, { recursive: true }); } catch {}
      const file = `${dir}/${fileNameOf(task)}`;
      const outcome = await handOver(file, task.id, a, task);
      notify(handedNotice(outcome, a, file));
      closeOverlay(overlay);
    });
  }

  quickTaskView(t) {
    const { address } = props().quickTask;
    const a = liveAgents().find((x) => x.address === address);
    const hint = !a ? "That agent is gone." : isFree(a)
      ? "It's free: it gets the task right away, in its session."
      : a.status === "blocked" ? "It waits for you now: the task is queued and goes to it after that turn."
        : "It's working: the task is queued and goes to it when its turn ends.";
    return v_flex().w_full().p(10).gap(8).bg(t.popover).text_size(12.8)
      .child(h_flex().gap(8).items_center()
        .child(a?.program ? agentIcon(a.program, 14, t.foreground) : div())
        .child(div().flex_1().min_w(0).truncate().text_size(12).font_medium()
          .child(a ? `New task for ${agentLabel(a)} (${address})` : `New task for ${address}`)))
      .child(Input.new(this.quickInput).w_full().h(32).px(8).rounded(6).border_1().border_color(t.accent)
        .bg(t.background).text_size(13).text_color(t.foreground))
      .child(div().w_full().whitespace_normal().text_size(11).text_color(this.starting ? t.working : t.dim)
        .child(this.starting ?? hint));
  }

  // ---------- "New task" from anywhere: a small dialog; the board doesn't have to be open ----------

  initNewTask(cx) {
    const given = props().newTask ?? {};
    this.ntRegistry = [];
    this.ntUsed = new Map(); // project -> how many tasks have it
    this.ntSaving = false;
    this.ntError = null;
    this.ntOnProject = false;
    this.ntTitle = InputState.new({ placeholder: "What to do… Enter adds it to To do", value: oneLine(given.title) });
    this.ntDefault = given.project != null ? oneLine(given.project) : spaceDefaultProject([]);
    this.ntProject = InputState.new({ placeholder: "No project", value: this.ntDefault });
    for (const input of [this.ntTitle, this.ntProject]) {
      input.on("submit", (_e, cx) => this.submitNewTask(cx));
      input.on("change", (_e, cx) => { this.ntError = null; cx.notify(); });
    }
    this.ntProject.on("focus", (_e, cx) => { this.ntOnProject = true; cx.notify(); });
    this.ntProject.on("blur", (_e, cx) => { this.ntOnProject = false; cx.notify(); });
    this.ntTitle.focus();
    if (checking()) return;
    // The projects to pick from: the saved ones and the ones tasks use (most used first). With the saved
    // folders known, the default can also come from the folder the person works in.
    cx.spawn(async (cx) => {
      const dir = `${appHome()}/board`;
      try { this.ntRegistry = parseRegistry(await readTextFile(`${dir}/projects.json`)); } catch {}
      try {
        for (const entry of await fs.readdir(`${dir}/tasks`)) {
          const name = String(entry).split(/[\\/]/).pop();
          const id = idOf(name);
          if (!id) continue;
          let text = null;
          try { text = await readTextFile(`${dir}/tasks/${name}`); } catch {}
          const project = text == null ? "" : parseTask(id, text).project;
          if (project) this.ntUsed.set(project, (this.ntUsed.get(project) ?? 0) + 1);
        }
      } catch {}
      // A better default, unless the person already changed the field.
      if (given.project == null && oneLine(this.ntProject.value()) === this.ntDefault) {
        this.ntDefault = spaceDefaultProject(this.ntRegistry);
        this.ntProject.set_value(this.ntDefault);
      }
      cx.notify();
    });
  }

  // Known projects: the most used first, then the saved ones without tasks.
  ntProjects() {
    const names = new Map();
    for (const [p, n] of this.ntUsed) names.set(p.toLowerCase(), { name: p, n: (names.get(p.toLowerCase())?.n ?? 0) + n });
    for (const p of this.ntRegistry) if (!names.has(p.name.toLowerCase())) names.set(p.name.toLowerCase(), { name: p.name, n: 0 });
    return [...names.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map((x) => x.name);
  }

  setNewTaskProject(name, cx) {
    this.ntProject.set_value(name);
    this.ntTitle.focus();
    cx.notify();
  }

  // Writes the new task's file into To do and closes the dialog. A board open anywhere shows it at once.
  submitNewTask(cx) {
    const text = oneLine(this.ntTitle.value());
    if (this.ntSaving) return;
    if (!text) return this.ntTitle.focus();
    // "Herdr-App" typed for the known "herdr-app": one project, not two.
    const typed = oneLine(this.ntProject.value());
    const project = this.ntProjects().find((p) => p.toLowerCase() === typed.toLowerCase()) ?? typed;
    // A long line: the start of it names the task, all of it is the description.
    const title = text.length > 80 ? `${text.slice(0, 77).trimEnd()}…` : text;
    const task = {
      id: newId(), title, project, column: "todo", created: Date.now(),
      description: text.length > 80 ? text : "", progress: "", extra: [],
    };
    const overlay = props().overlay;
    this.ntSaving = true;
    cx.notify();
    cx.spawn(async (cx) => {
      const dir = `${appHome()}/board/tasks`;
      try {
        await fs.mkdir(dir, { recursive: true });
        await writeTextFile(`${dir}/${fileNameOf(task)}`, serializeTask(task), null);
      } catch (e) {
        this.ntSaving = false;
        this.ntError = `Couldn't save it: ${e?.message ?? e}`;
        cx.notify();
        return;
      }
      notify({ title: "Added to To do", body: project ? `${title} · ${project}` : title, level: "success", timeout: 3000 });
      if (overlay) closeOverlay(overlay);
    });
  }

  newTaskView(t) {
    const typed = oneLine(this.ntProject.value()).toLowerCase();
    const known = this.ntProjects();
    const chips = known.slice(0, 10);
    // The project typed or picked, when it isn't among the chips shown: a chip of its own, first.
    const current = known.find((p) => p.toLowerCase() === typed);
    if (typed && current && !chips.includes(current)) chips.unshift(current);
    const field = (state, on) => Input.new(state).w_full().rounded(6).border_1().border_color(on ? t.accent : t.border)
      .bg(t.background).text_color(t.foreground);
    const button = (id, label, solid, action) => div().id(id).h(28).px(12).flex().flex_none().items_center().rounded(6)
      .text_size(12.5).cursor_pointer()
      .when(solid, (el) => el.bg(t.solid ?? t.accent).text_color(t.solid_foreground ?? t.accent_foreground).hover((s) => s.opacity(0.9)))
      .when(!solid, (el) => el.border_1().border_color(t.border).text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground)))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(label);
    return v_flex().id("new-task").w_full().p(14).gap(10).bg(t.popover).text_size(12.8)
      // Tab: from the title to the project and back.
      .on_key_down((e, cx) => {
        if (e.key !== "tab") return;
        if (this.ntOnProject) this.ntTitle.focus();
        else this.ntProject.focus();
        cx.stop_propagation();
      })
      .child(h_flex().gap(8).items_center()
        .child(svg("mods/board/kanban.svg").size(15).flex_none().text_color(t.accent))
        .child(div().text_size(14).font_semibold().text_color(t.foreground).child("New task"))
        .child(div().flex_1())
        .child(div().text_size(11.5).text_color(t.dim).child("goes to To do on the board")))
      .child(field(this.ntTitle, !this.ntOnProject).h(36).px(10).text_size(14))
      .child(h_flex().w_full().gap(8).items_center()
        .child(div().w(56).flex_none().text_size(12).text_color(t.muted).child("Project"))
        .child(div().flex_1().min_w(0).child(field(this.ntProject, this.ntOnProject).h(30).px(8).text_size(12.8))))
      .when(chips.length > 0, (el) => el.child(h_flex().w_full().pl(64).gap(6).flex_wrap()
        .children(chips.map((p, i) => this.chip(`nt-p-${i}`, p, null, p.toLowerCase() === typed, t,
          (cx) => this.setNewTaskProject(p, cx), { color: projectColor(p, t) })))
        .child(this.chip("nt-none", "No project", null, !typed, t, (cx) => this.setNewTaskProject("", cx)))))
      .when(Boolean(this.ntError), (el) => el.child(div().w_full().whitespace_normal().text_size(11.5).text_color(t.blocked)
        .child(this.ntError)))
      .child(h_flex().w_full().gap(8).items_center().pt(2)
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(this.ntSaving ? t.working : t.dim)
          .child(this.ntSaving ? "Adding…" : "Enter adds it · Tab: project · Esc closes"))
        .child(button("nt-cancel", "Cancel", false, () => closeOverlay(props().overlay)))
        .child(button("nt-add", "Add to To do", true, (cx) => this.submitNewTask(cx))));
  }

  // ---------- the start window: who, model, effort ----------

  installedAgents() {
    return (this.choices ?? []).filter((a) => a.installed && a.key && !HIDDEN_AGENTS.has(a.key));
  }

  runningAgents() {
    const m = props().startMenu;
    let list = agentChoices(m.space, m.project, m.registry);
    // A plan is made now: only agents that are free (no board task in progress, no other plan).
    if (m.refine) list = list.filter((a) => isFree(a) && !this.holding?.has(a.address));
    // The session that made the plan comes first.
    if (m.planner) list = [...list.filter((a) => a.address === m.planner), ...list.filter((a) => a.address !== m.planner)];
    return list;
  }

  // Who gets the task: what the person clicked; else a new session with the agent used last time
  // (the first installed one); else the first running agent.
  // Its earlier conversation, when it can be resumed here (found, its agent installed, a place to open it).
  resumable() {
    const conv = this.conv;
    if (!conv || !props().startMenu.canStart) return null;
    return this.installedAgents().some((a) => a.key === conv.agent) ? conv : null;
  }

  currentWho() {
    const m = props().startMenu;
    const installed = m.canStart ? this.installedAgents() : [];
    const running = this.runningAgents();
    const w = this.who;
    const conv = this.resumable();
    if (w?.kind === "new" && installed.some((a) => a.key === w.key)) return w;
    if (w?.kind === "running" && running.some((a) => a.address === w.address)) return w;
    // Continue: its own conversation first, when it's still there.
    if (conv && (!w || w.kind === "resume")) return { kind: "resume", key: conv.agent };
    // The session that made the plan, when it's free: it knows the plan and the answers best.
    const planner = m.planner && !w ? running.find((a) => a.address === m.planner && isFree(a) && !this.holding?.has(a.address)) : null;
    if (planner) return { kind: "running", address: planner.address };
    const usual = installed.find((a) => a.key === this.lastAgent) ?? installed[0];
    if (usual) return { kind: "new", key: usual.key };
    return running[0] ? { kind: "running", address: running[0].address } : null;
  }

  // An agent's models and what its Default means: the saved list shows at once, a fresh one follows.
  async loadLists(key, cx) {
    if (!key || !MODEL_AGENTS.has(key) || this.listState[key]) return;
    this.listState[key] = "loading";
    cx.notify();
    let fresh = null;
    try { fresh = await loadModels(key); } catch {}
    this.usual[key] = await loadUsual(key);
    if (fresh?.length) {
      this.modelLists[key] = fresh;
      setShared(MODEL_LISTS, { ...(shared(MODEL_LISTS) ?? {}), [key]: fresh });
    }
    this.listState[key] = fresh ? "ok" : "failed";
    this.reveal = true;
    this.takeKeyboard();
    cx.notify();
  }

  // Typing goes to the model search when it shows (long lists), else the window keeps the keys (Enter).
  searchShown() {
    const c = this.choice();
    return Boolean(c?.agent) && MODEL_AGENTS.has(c.agent.key) && c.models.length > 8;
  }

  takeKeyboard() {
    if (this.searchShown()) return this.modelSearch.focus();
    this.modelSearch.blur();
    this.handle.focus();
  }

  setWho(who, cx) {
    this.who = who;
    this.modelSearch.set_value("");
    this.reveal = true;
    this.takeKeyboard();
    cx.notify();
    if (who.kind !== "running") cx.spawn(async (cx) => this.loadLists(who.key, cx));
  }

  // The models that have every search word.
  matchingModels(models) {
    const words = oneLine(this.modelSearch?.value()).toLowerCase().split(" ").filter(Boolean);
    if (!words.length) return models;
    return models.filter((m) => {
      const text = `${m.group} ${m.id} ${m.name}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }

  // The choice as it stands: who, and for a new session its agent, model and effort. Only what the
  // lists still offer: a model that's gone, or an effort this model doesn't take, falls back to Default.
  choice() {
    const who = this.currentWho();
    if (!who) return null;
    if (who.kind === "running") {
      const a = this.runningAgents().find((x) => x.address === who.address);
      return a ? { who, running: a } : null;
    }
    const agent = this.installedAgents().find((a) => a.key === who.key);
    if (!agent) return null;
    const key = agent.key;
    const models = MODEL_AGENTS.has(key) ? this.modelLists[key] ?? [] : [];
    const pick = this.picks[key] ?? { model: null, effort: null };
    let model = pick.model ? models.find((x) => x.id === pick.model) ?? null : null;
    let wanted = pick.effort;
    if (pick.model && !model) {
      // Saved before models were folded by effort: "gemini-x-high" is model "gemini-x", effort "high".
      const family = models.find((x) => x.variants && Object.values(x.variants).includes(pick.model));
      if (family) {
        model = family;
        wanted = wanted ?? Object.keys(family.variants).find((e) => family.variants[e] === pick.model);
      } else if (!models.length) {
        // The list hasn't come yet: the saved name stands until it does.
        model = { group: "", id: pick.model, name: pick.model };
      }
    }
    const efforts = effortsFor(key, model, models, this.usual[key]?.model ?? null);
    const effort = wanted && efforts.includes(wanted) ? wanted : null;
    return { who, agent, models, model, efforts, effort, resume: who.kind === "resume" ? this.resumable() : null };
  }

  // A model or an effort clicked. Kept as it shows now, so a level another model took doesn't come back later.
  setPick(change, cx) {
    const c = this.choice();
    if (!c?.agent) return;
    this.picks[c.agent.key] = { model: c.model?.id ?? null, effort: c.effort ?? null, ...change };
    cx.notify();
  }

  // Enter: with search words typed it takes the first model found; otherwise it starts.
  enter(cx) {
    const now = Date.now();
    if (now - (this.enterAt ?? 0) < 250) return; // the field's own Enter and the window's are one press
    this.enterAt = now;
    const c = this.choice();
    if (c?.agent && oneLine(this.modelSearch.value())) {
      const first = this.matchingModels(c.models)[0];
      if (first) {
        this.setPick({ model: first.id }, cx);
        this.modelSearch.set_value("");
        this.reveal = true;
      }
      cx.notify();
      return;
    }
    this.go(cx);
  }

  // Start: the task goes to the running agent picked, or a new session starts as chosen (and the
  // choice is remembered for next time).
  go(cx) {
    const c = this.choice();
    if (!c || this.starting) return;
    const m = props().startMenu;
    if (c.running) return m.refine ? this.giveRefine(c.running, cx) : this.giveTo(c.running, cx);
    const key = c.agent.key;
    if (MODEL_AGENTS.has(key)) this.picks[key] = { model: c.model?.id ?? null, effort: c.effort ?? null };
    setShared(m.refine ? LAST_REFINE : LAST_START, { agent: key, picks: this.picks });
    this.startWith(c.agent, c.model, c.effort, cx, c.resume);
  }

  // Opens a new tab in the project's space with the chosen agent (and model), hands it the
  // task, and moves the task to In progress. `model`: an entry of the agent's list, `effort`: a
  // level's name; null for either: as the agent is set up.
  // `resume`: its earlier conversation (findConversation): reopened instead of a new one.
  // Refine (props.startMenu.refine): the new session only makes the plan; the task stays in To do
  // with "refine: working" and "planner: <its terminal>".
  startWith(agent, model, effort, cx, resume = null) {
    if (this.starting) return;
    const m = props().startMenu;
    this.starting = `${resume ? "Resuming" : "Starting"} ${choiceText(agent.name, model, effort)}${m.refine ? " to make the plan" : ""}…`;
    cx.notify();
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
      // Refine: it stays in To do (planned while its file may still be renamed: the agent is told its path now).
      let plan = false;
      for (let attempt = 0; attempt < 3; attempt++) {
        const text = await readTextFile(file);
        if (text == null) break;
        const task = parseTask(m.id, text);
        plan = planned(task);
        if (m.refine) {
          if (task.column !== "todo" || task.agent || task.queued) {
            notify({ title: "Not planned", body: "The task isn't waiting in To do any more (started or queued meanwhile).", level: "warning", timeout: 6000 });
            closeOverlay(overlay);
            return;
          }
          task.refine = "studying";
          task.planner = "";
        } else {
          if (task.column === "doing" && !m.cont) break;
          task.column = "doing";
        }
        // From now: a gone agent named in it isn't "lost" while the new one starts.
        task.started = Date.now();
        try {
          await writeTextFile(file, serializeTask(task), text);
          break;
        } catch {}
      }
      const name = m.refine ? `Plan · ${m.title}` : m.title;
      const tab = name.length > 30 ? `${name.slice(0, 30)}…` : name;
      // A run: the tasks after this one go into the new session's queue.
      const more = m.refine ? [] : m.more ?? [];
      const message = m.refine ? refineMessage(shownPath(file), m.id)
        : resume ? resumeMessage(shownPath(file), more.length > 0)
          : m.cont ? continueMessage(shownPath(file), more.length > 0) : startMessage(shownPath(file), more.length > 0, plan);
      const direct = TASK_AS_ARGUMENT.has(agent.key);
      const extra = direct ? { task: message } : {};
      const before = new Set(panes().map((p) => p.terminal).filter(Boolean));
      // Claude Code gets its conversation id from the board, so Continue can resume it later.
      const sid = !resume && agent.key === "claude" ? newUuid() : null;
      const argv = resume ? resumeArgv(agent, model, effort, resume.session)
        : [...argvFor(agent, model, effort), ...(sid ? ["--session-id", sid] : [])];
      // A conversation resumes in the folder it started in (Claude Code keeps it per folder).
      const folder = (resume?.cwd || m.folder) ?? null;
      // A project not open in Herdr yet: a new space in its folder, named like the project.
      if (m.create) run("space.new", { name: m.spaceName, folder, tab, argv, ...extra, machine: "" });
      else run("tab.new", { space: m.space, ...(folder ? { folder } : {}), name: tab, argv, ...extra });
      const terminal = await waitUntil(cx, () => panes().find((p) => p.terminal && !before.has(p.terminal))?.terminal, 10000);
      // The task remembers its agent: the board shows how it's doing and goes to it.
      if (terminal) {
        for (let attempt = 0; attempt < 3; attempt++) {
          const text = await readTextFile(file);
          if (text == null) break;
          const task = parseTask(m.id, text);
          if (m.refine) {
            // The planner: the card shows how the plan goes, and Start offers this session later.
            if (!inPlanning(task)) break;
            task.planner = terminal;
          } else {
            setAgent(task, terminal);
            task.session = resume ? `${resume.agent}:${resume.session}` : sid ? `claude:${sid}` : "";
          }
          task.started = Date.now();
          try {
            await writeTextFile(file, serializeTask(task), text);
            break;
          } catch {}
        }
      }
      if (more.length) {
        // Behind the first task (it's in progress with that terminal now, so the queue waits for it).
        const queued = terminal ? await queueBehind(more, terminal) : 0;
        notify(terminal
          ? {
            title: `Run started: ${agent.name} has the first task, ${queued} more in its queue`,
            body: QUEUE_RULE + (queued < more.length ? ` ${more.length - queued} changed meanwhile and stayed out.` : ""),
            level: "success",
            timeout: 7000,
          }
          : {
            title: "The other tasks weren't queued",
            body: "The new session's terminal didn't show up. Once it runs, give them to it with Start with….",
            level: "warning",
            timeout: 12000,
          });
      }
      if (!direct) {
        // Typed in once the agent is up and says it's idle (Herdr's own send, Enter included).
        let sent = false;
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

  // The start window: three columns (who · model · effort), then what will start and the Start button.
  startMenu(t) {
    const m = props().startMenu;
    if (this.starting) {
      return v_flex().size_full().p(24).gap(8).items_center().justify_center().rounded(8).bg(t.popover).text_size(13)
        .child(h_flex().gap(9).items_center()
          .child(svg("mods/workspace-chrome/spinner.svg").size(15).flex_none().text_color(t.working).spin(900))
          .child(div().font_medium().text_color(t.foreground).child(this.starting)))
        .child(div().text_size(11.5).text_color(t.dim).child(m.refine ? "It gets the task as soon as it's ready, to make a plan." : "The task is sent as soon as it's ready."));
    }
    const c = this.choice();
    const who = c?.who ?? null;
    const installed = m.canStart ? this.installedAgents() : [];
    const running = this.runningAgents();
    const names = agentNames();
    const links = shared(LINKS) ?? {};
    const more = m.more ?? [];
    const project = oneLine(m.project);
    const key = c?.agent?.key ?? null;
    const choosable = Boolean(key) && MODEL_AGENTS.has(key); // its model and effort can be set here
    const usual = (key && this.usual[key]) || {};
    const state = key ? this.listState[key] : null;

    const title = (text) => div().w_full().px(13).pt(10).pb(4).flex_none().text_size(11).font_semibold().text_color(t.muted).child(text);
    const heading = (text) => div().w_full().px(8).pt(8).pb(4).flex_none().text_size(11).text_color(t.dim).truncate().child(text);
    const note = (text) => div().w_full().px(8).py(6).flex_none().whitespace_normal().text_size(11.5).text_color(t.dim).child(text);
    const check = () => svg("mods/board/check.svg").size(13).flex_none().text_color(t.accent);
    const aside = (text, width) => div().flex_none().max_w(width).truncate().text_size(11).text_color(t.dim).child(text);
    const row = (id, on, height, action) => h_flex().id(id).w_full().h(height).px(8).gap(9).rounded(7).flex_none().items_center()
      .text_color(t.foreground).cursor_pointer()
      .when(on, (el) => el.bg(t.selected))
      .when(!on, (el) => el.hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); });

    // ---- who ----
    const newRows = installed.map((a) => {
      const on = who?.kind === "new" && who.key === a.key;
      // What it started with last time: a click on it brings that back.
      const p = MODEL_AGENTS.has(a.key) ? this.picks[a.key] : null;
      const lastModel = p?.model ? (this.modelLists[a.key] ?? []).find((x) => x.id === p.model)?.name ?? p.model : null;
      const last = [lastModel, p?.effort ? effortName(p.effort) : null].filter(Boolean).join(" · ");
      return row(`start-${a.key}`, on, 32, (cx) => this.setWho({ kind: "new", key: a.key }, cx))
        .child(agentIcon(a, 14, t.foreground))
        .child(div().flex_1().min_w(0).truncate().child(a.name))
        .when(!on && Boolean(last), (el) => el.child(aside(last, 150)))
        .when(on, (el) => el.child(check()));
    });
    const runRows = running.map((a) => {
      const on = who?.kind === "running" && who.address === a.address;
      // A board task in progress with it comes first, even when its turn ended (it may have asked something).
      const holding = Boolean(this.holding?.has(a.address));
      const now = isFree(a) && !holding;
      const color = now ? t.done : a.status === "blocked" ? t.blocked : t.working;
      const task = links[a.address]?.title;
      // The session that made this task's plan.
      const made = a.address === m.planner;
      return row(`give-${a.address}`, on, 42, (cx) => this.setWho({ kind: "running", address: a.address }, cx))
        .child(agentIcon(a.program, 14, t.foreground))
        .child(v_flex().flex_1().min_w(0)
          .child(h_flex().gap(6).items_center()
            .child(div().flex_1().min_w(0).truncate().child(agentLabel(a, names)))
            .child(div().flex_none().text_size(11).text_color(color).child(m.refine ? "plans now" : handHint(a, holding))))
          .child(div().w_full().truncate().text_size(11).text_color(made ? t.accent : t.dim)
            .child([made ? "made its plan" : null, a.program?.name, a.address, a.space_name, task && !made ? `on “${task}”` : null]
              .filter(Boolean).join(" · "))))
        .when(on, (el) => el.child(check()));
    });
    // Continue: its earlier conversation, resumed (Claude Code, Codex), when it's still there.
    const conv = this.conv;
    const convAgent = conv ? (this.choices ?? []).find((a) => a.key === conv.agent) : null;
    const resumable = this.resumable();
    const resumeOn = who?.kind === "resume";
    const resumeRows = !m.cont ? [] : conv === undefined ? [note("Looking for its earlier conversation…")]
      : !conv ? [note("Its earlier conversation wasn't found (deleted, or kept by an agent the board can't read). A new session reads the task file and its Progress.")]
        : !resumable ? [note(!m.canStart ? `It was found, but "${m.project || "the task"}" needs a folder (+ Project) to open it.`
          : `It was found in ${convAgent?.name ?? conv.agent}, which isn't installed here.`)]
          : [row("resume", resumeOn, 42, (cx) => this.setWho({ kind: "resume", key: conv.agent }, cx))
            .tooltip(`${conv.cwd ?? ""} · ${conv.session}`)
            .child(convAgent ? agentIcon(convAgent, 14, t.foreground) : div())
            .child(v_flex().flex_1().min_w(0)
              .child(div().w_full().truncate().child(`${convAgent?.name ?? conv.agent} · the same conversation`))
              .child(div().w_full().truncate().text_size(11).text_color(t.dim)
                .child([conv.handed ? `task given ${dur(Date.now() - conv.handed)} ago` : null, conv.at ? `last active ${dur(Date.now() - conv.at)} ago` : null,
                  conv.session.slice(0, 8)].filter(Boolean).join(" · "))))
            .when(resumeOn, (el) => el.child(check()))];
    const whoColumn = v_flex().w(280).flex_none().min_h(0)
      .child(title("Who does it"))
      .child(v_flex().id("who-list").flex_1().min_h(0).w_full().px(5).pb(5).overflow_y_scrollbar()
        .when(Boolean(m.cont), (el) => el.child(heading("Its earlier conversation · resume it")).children(resumeRows))
        .when(Boolean(m.canStart), (el) => el
          .child(heading(m.create ? `New session · a new space for ${m.spaceName}` : `New session · a new tab in ${m.spaceName}`))
          .children(newRows)
          .when(installed.length === 0, (el) => el.child(note(this.failed ? "Could not check installed agents." : "Checking installed agents…"))))
        .when(!m.canStart, (el) => el
          .child(heading("New session"))
          .child(note(project ? `It needs a folder for "${m.project}": set it with + Project.` : "It needs a project: give the task one.")))
        .child(heading((project ? `Running agents of ${project}` : "Running agents") + (m.refine ? " · free ones, the same session" : " · the same session")))
        .children(runRows)
        .when(running.length === 0, (el) => el.child(note((project ? `No agent of ${project} ${m.refine ? "is free" : "runs"} now.` : `No agent ${m.refine ? "is free" : "runs"} now.`) +
          (m.refine ? " A busy one isn't offered: the plan is made now." : "")))));

    // ---- model ----
    const modelRows = [];
    let at = -1; // the chosen row's place in the list, to bring it into view
    const searching = Boolean(oneLine(this.modelSearch.value()));
    if (c?.running) {
      const a = c.running;
      const holding = Boolean(this.holding?.has(a.address));
      modelRows.push(note("A running session keeps the model and effort it started with."));
      if (m.refine) modelRows.push(note("It gets the task now, in its session, and only makes the plan: the task stays in To do."));
      else modelRows.push(note(isFree(a) && !holding ? "It's free: it gets the task now, in its session."
        : holding ? "It has a task in progress: the board sends this one when that task is marked finished (goes to Review)."
          : "It's busy: the board sends the task when its turn ends."));
    } else if (c && !choosable) {
      modelRows.push(note(`${c.agent.name} starts as it is set up: the board can't choose its model or effort.`));
    } else if (c) {
      if (!searching) {
        if (!c.model) at = modelRows.length;
        modelRows.push(row("model-default", !c.model, 30, (cx) => this.setPick({ model: null }, cx))
          .tooltip("As the agent is set up")
          .child(div().flex_1().min_w(0).truncate().child("Default"))
          .when(Boolean(usual.model), (el) => el.child(aside(usual.model, 170)))
          .when(!c.model, (el) => el.child(check())));
      }
      // A saved model while its list hasn't come yet.
      if (c.model && !c.models.length) {
        modelRows.push(row("model-saved", true, 30, () => {})
          .child(div().flex_1().min_w(0).truncate().child(c.model.name)).child(aside("last used", 90)).child(check()));
      }
      const list = this.matchingModels(c.models);
      let group = null;
      for (const x of list) {
        if (x.group !== group) {
          group = x.group;
          modelRows.push(heading(group));
        }
        const on = c.model?.id === x.id;
        if (on) at = modelRows.length;
        modelRows.push(row(`model-${x.id}`, on, 30, (cx) => this.setPick({ model: x.id }, cx))
          .child(div().flex_1().min_w(0).truncate().child(x.name))
          .when(Boolean(x.hint), (el) => el.child(aside(x.hint, 170)))
          .when(on, (el) => el.child(check())));
      }
      if (list.length === 0) {
        modelRows.push(note(searching ? "No model matches." : state === "failed" ? "Couldn't get the model list; Default still works."
          : state === "ok" ? "No models listed." : "Getting the model list…"));
      }
      if (this.reveal && at >= 0) {
        this.modelScroll.scroll_to_item(at);
        this.reveal = false;
      }
    }
    const modelColumn = v_flex().flex_1().min_w(0).min_h(0).border_l_1().border_color(t.border)
      .child(title("Model"))
      .when(this.searchShown(), (el) => el.child(div().w_full().px(8).pb(4).flex_none()
        .child(Input.new(this.modelSearch).w_full().h(30).px(8).rounded(6).border_1().border_color(t.input)
          .bg(t.background).text_size(12.5).text_color(t.foreground))))
      .child(v_flex().id("model-list").track_scroll(this.modelScroll).flex_1().min_h(0).w_full().px(5).pb(5)
        .overflow_y_scrollbar().children(modelRows));

    // ---- effort ----
    const effortRows = [];
    if (c?.agent && choosable && c.efforts.length) {
      // What Default gives: Codex's own setting, else the model's usual level; Claude's setting.
      const usualEffort = usual.effort ?? (key === "codex" ? (c.model ?? c.models.find((x) => x.id === usual.model))?.usual : null) ?? null;
      effortRows.push(row("effort-default", !c.effort, 30, (cx) => this.setPick({ effort: null }, cx))
        .tooltip("As the agent is set up")
        .child(div().flex_1().min_w(0).truncate().child("Default"))
        .when(Boolean(usualEffort), (el) => el.child(aside(effortName(String(usualEffort)), 70)))
        .when(!c.effort, (el) => el.child(check())));
      for (const e of c.efforts) {
        const on = c.effort === e;
        effortRows.push(row(`effort-${e}`, on, 30, (cx) => this.setPick({ effort: e }, cx))
          .child(div().flex_1().min_w(0).truncate().child(effortName(e)))
          .when(on, (el) => el.child(check())));
      }
    } else if (c?.agent && choosable) {
      effortRows.push(note(key === "opencode" && !c.model ? "Pick a model first: OpenCode sets effort per model."
        : c.model && !c.models.length ? "Getting the levels…" : c.model ? "This model has no effort levels."
          : state === "ok" || state === "failed" ? "No effort levels to choose." : "Getting the levels…"));
    } else {
      effortRows.push(note("—"));
    }
    const effortColumn = v_flex().w(180).flex_none().min_h(0).border_l_1().border_color(t.border)
      .child(title("Effort"))
      .child(v_flex().id("effort-list").flex_1().min_h(0).w_full().px(5).pb(5).overflow_y_scrollbar().children(effortRows));

    // ---- what will start, and the button ----
    let summary = "Nothing to start with";
    let label = "Start";
    if (c?.running && m.refine) {
      summary = `Plan with ${agentLabel(c.running, names)} (${c.running.address}) · the same session`;
      label = "Refine";
    } else if (c?.running) {
      const a = c.running;
      const now = isFree(a) && !this.holding?.has(a.address);
      summary = `${agentLabel(a, names)} (${a.address}) · the same session · ${now ? "gets it now" : "it goes into its queue"}`;
      label = now ? "Send" : "Queue";
    } else if (c?.resume) {
      summary = [`Resume its conversation in ${m.create ? "a new space" : m.spaceName}`, c.agent.name,
        ...(choosable ? [c.model ? c.model.name : "its model", c.effort ? `${effortName(c.effort)} effort` : "its effort"] : [])].join(" · ");
      label = "Resume";
    } else if (c) {
      summary = [m.create ? `New space for ${m.spaceName}` : `New tab in ${m.spaceName}`, c.agent.name,
        ...(choosable ? [c.model ? c.model.name : "default model", c.effort ? `${effortName(c.effort)} effort` : "default effort"] : [])]
        .join(" · ");
      if (m.refine) {
        summary = `Plan with: ${summary}`;
        label = "Refine";
      }
    }
    const button = (id, text, solid, action) => h_flex().id(id).h(30).px(14).gap(8).flex_none().items_center().rounded(7)
      .border_1().text_size(12.5).font_medium().cursor_pointer()
      .when(solid, (el) => el.bg(t.solid).border_color(t.solid).text_color(t.solid_foreground).hover((s) => s.opacity(0.88)))
      .when(!solid, (el) => el.bg(t.raised).border_color(t.input).text_color(t.foreground).hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(text);
    const footer = h_flex().w_full().flex_none().px(14).py(10).gap(10).items_center()
      .child(div().id("start-summary").flex_1().min_w(0).truncate().text_size(12.5).text_color(c ? t.foreground : t.dim).tooltip(summary)
        .child(summary))
      .child(button("start-cancel", "Cancel", false, () => closeOverlay(props().overlay)))
      .child(c
        ? button("start-go", label, true, (cx) => this.go(cx)).child(div().text_size(10.5).opacity(0.7).child("Enter"))
        : h_flex().h(30).px(14).flex_none().items_center().rounded(7).bg(t.raised).text_size(12.5).text_color(t.dim).child(label));

    const header = v_flex().w_full().flex_none().px(14).pt(12).pb(10).gap(3)
      .child(h_flex().w_full().gap(8).items_center()
        .child(svg(`mods/board/${m.refine ? "refine" : "play"}.svg`).size(13).flex_none().text_color(t.accent))
        .child(div().flex_none().text_size(14).font_semibold()
          .child(m.refine ? "Refine task" : m.cont ? (more.length ? `Continue task (+${more.length} queued)` : "Continue task")
            : more.length ? `Run ${more.length + 1} tasks` : "Start task"))
        .child(div().flex_1().min_w(0).truncate().text_size(13).text_color(t.muted).child(m.title))
        .child(div().flex_none().text_size(11).text_color(t.dim).child("Esc")))
      // Refine: what the agent does (and doesn't).
      .when(Boolean(m.refine), (el) => el.child(div().w_full().whitespace_normal().text_size(11.5).text_color(t.dim)
        .child("The agent only prepares it: first it studies the task and what it touches (the project's files, links, related tasks), " +
          "then rewrites the description into What I found, Goal, Steps, Done when and Needs from you, asks what it still needs, " +
          "and splits a big task into subtasks. It changes nothing in the project. You approve the plan, then Start.")))
      // Continue: someone worked on it before; whoever goes on reads its Progress.
      .when(Boolean(m.cont) && !m.refine, (el) => el.child(div().w_full().whitespace_normal().text_size(11.5).text_color(t.dim)
        .child(`${m.previous ? `${m.previous} worked on it before. ` : ""}Whoever you pick is told to read the task file and its Progress first, then go on.`)))
      // A run: what the chosen agent gets.
      .when(more.length > 0, (el) => el.child(div().w_full().whitespace_normal().text_size(11.5).text_color(t.accent)
        .child("One agent does them one by one, starting with this one. Each next task starts when the one before is marked finished.")));

    return v_flex().id("start-root").track_focus(this.handle)
      .on_key_down((e, cx) => {
        if (e.key !== "enter") return;
        this.enter(cx);
        cx.stop_propagation();
      })
      .size_full().min_h(0).rounded(8).bg(t.popover).text_size(12.8).text_color(t.foreground)
      .child(header)
      .child(div().flex().flex_row().flex_1().min_h(0).w_full().border_t_1().border_b_1().border_color(t.border)
        .child(whoColumn)
        .child(modelColumn)
        .child(effortColumn))
      .child(footer);
  }

  // The "Start with…" button: opens the start window (who, model, effort).
  // Off only when there's neither: none of the project's agents runs and the board can't tell
  // where the project lives.
  // Herdr stops a mod's draw after 50 ms ("This view could not be re-rendered; interrupted"), so
  // what every card asks the same is worked out once per draw: `memo(key, f)` keeps f's answer
  // until the draw ends (outside a draw it just calls f).
  memo(key, f) {
    if (!this.drawCache) return f();
    if (!this.drawCache.has(key)) this.drawCache.set(key, f());
    return this.drawCache.get(key);
  }

  startButton(task, t, id = "start-with", compact = false) {
    const target = this.memo(`target:${oneLine(task.project).toLowerCase()}`, () => this.startTarget(task));
    const running = this.memo(`running:${oneLine(task.project).toLowerCase()}`,
      () => agentChoices(null, task.project, this.registry).length > 0);
    const why = !oneLine(task.project)
      ? "Give the task a project first"
      : `No agent of "${task.project}" runs, and no open space or saved folder for it: set its folder with + Project`;
    const last = target ? this.memo("last-start", lastStartText) : "";
    const tip = [running ? `A running agent of ${oneLine(task.project) || "any project"} (the same session)` : null,
      target?.create ? `a new space in ${target.create.folder}` : target ? `a new tab in ${target.space?.name ?? ""}` : null]
      .filter(Boolean).join(", or ") + (last ? `. Opens on the last choice: ${last}` : "");
    const on = Boolean(target) || running;
    // Saved first: a project just typed into the opened task decides the list and the place.
    const start = (cx) => {
      if (this.open === task.id) this.saveDetail(cx);
      if (this.kindOf(task, this.agentStates()) === "lost") this.openContinue(task);
      else this.openStartMenu(task, this.startTarget(task));
    };
    const word = workedOn(task) ? "Continue with…" : "Start with…";
    const open = (_e, cx) => { cx.stop_propagation(); start(cx); };
    if (compact) return on ? this.iconButton(id, "play", t, t.foreground, start, `${word} ${tip}`) : null;
    return h_flex().id(id).h(26).px(10).gap(6).flex_none().items_center().rounded(6).text_size(12).font_medium()
      .when(on, (el) => el.bg(t.solid).text_color(t.solid_foreground).cursor_pointer()
        .hover((s) => s.opacity(0.88))
        .tooltip(tip.charAt(0).toUpperCase() + tip.slice(1))
        .on_click(open))
      .when(!on, (el) => el.bg(t.raised).text_color(t.dim).tooltip(why))
      .child(word)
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
    this.progressEditing = false;
    this.descEditing = false;
    this.replyInput?.set_value("");
    this.armed = null;
    this.notice = null;
    cx.notify();
  }

  closeDetail(cx) {
    this.saveDetail(cx);
    if (this.newProject?.forTask) this.newProject = null;
    this.progressEditing = false;
    this.descEditing = false;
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
    // The progress as it was when the person started changing it: what an agent added since is kept.
    const progressWas = this.base.progress;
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
        if (editedProgress) {
          // An agent appended to the progress while the person edited it: their edit, then its new lines.
          const added = t.progress !== progressWas && t.progress.startsWith(progressWas) ? t.progress.slice(progressWas.length) : "";
          t.progress = added.trim() ? cleanText(`${progress}\n\n${cleanText(added)}`) : progress;
        }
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

  // "Edit": the progress becomes a text field (with what the file says now, if untouched).
  editProgress(task, cx) {
    if (cleanText(this.progressInput.value()) === this.base?.progress && task.progress !== this.base.progress) {
      this.progressInput.set_value(task.progress);
      this.base.progress = task.progress;
    }
    this.progressEditing = true;
    this.progressInput.focus();
    cx.notify();
  }

  // "Done editing": saved, and shown as formatted text again.
  stopEditingProgress(cx) {
    this.saveDetail(cx);
    this.progressEditing = false;
    this.progressInput.blur();
    this.handle.focus();
    cx.notify();
  }

  // A link in an agent's progress or result: web pages in the browser, files with their app.
  // A relative path is looked up in the task's project folder.
  openLink(url, task, cx) {
    this.linkAt = Date.now();
    const u = String(url ?? "").trim();
    if (/^https?:\/\//i.test(u)) return cx.open_url(u);
    let p = u.replace(/^file:\/\/(?:localhost)?/i, "");
    try { p = decodeURIComponent(p); } catch {}
    p = p.replace(/#L?\d+(?:-L?\d+)?$/i, "");
    if (/^\/[A-Za-z]:[\\/]/.test(p)) p = p.slice(1);
    if (p.startsWith("~")) p = home() + p.slice(1);
    // Some other kind of link (mailto:, vscode://): not a file.
    if (!p || (!/^[A-Za-z]:[\\/]/.test(p) && /^[a-z][a-z0-9+.-]+:/i.test(p))) {
      notify({ title: "Can't open that link", body: u, level: "warning", timeout: 4000 });
      return;
    }
    if (!/^[A-Za-z]:[\\/]/.test(p) && !p.startsWith("/") && !p.startsWith("\\\\")) {
      const folder = this.entryFor(task?.project)?.folder
        || spaces().find((s) => oneLine(s.name).toLowerCase() === oneLine(task?.project).toLowerCase())?.folder;
      if (!folder) {
        notify({ title: "Can't open that file", body: `${p}: no folder known for this task's project.`, level: "warning", timeout: 5000 });
        return;
      }
      p = `${folder.replace(/[\\/]+$/, "")}/${p}`;
    }
    const path = shownPath(p);
    cx.spawn(async () => {
      let ok = false;
      try {
        // Documents open with their app; anything else (a script, a program) is only shown in its
        // folder: a click on an agent's link must never run something.
        const doc = DOC_EXT.test(path);
        if (onWindows()) {
          // The path goes in as a quoted literal: nothing in it runs.
          const literal = `'${path.replace(/'/g, "''")}'`;
          const r = await exec("pwsh", ["-NoLogo", "-NoProfile", "-Command",
            `$p = ${literal}; if (Test-Path -LiteralPath $p -PathType Container) { Invoke-Item -LiteralPath $p } ` +
            `elseif (Test-Path -LiteralPath $p) { ${doc ? "Invoke-Item -LiteralPath $p" : "explorer.exe \"/select,$p\"; exit 0"} } else { exit 3 }`],
            { timeout: 20000 });
          ok = r.code === 0;
        } else {
          const mac = window()?.platform === "macos";
          const r = doc || !mac
            ? await exec(mac ? "open" : "xdg-open", [doc ? path : path.replace(/\/[^/]*$/, "") || "/"], { timeout: 20000 })
            : await exec("open", ["-R", path], { timeout: 20000 });
          ok = r.code === 0;
        }
      } catch {}
      if (!ok) notify({ title: "Couldn't open the file", body: path, level: "warning", timeout: 5000 });
    });
  }

  // "5/7": the progress's ticked checkboxes out of all.
  checkBadge(c, t, id) {
    const all = c.done === c.total;
    const color = all ? t.done : t.muted;
    return h_flex().id(id).flex_none().h(18).px(6).gap(4).rounded(4).bg(all ? t.done + "1f" : t.hover)
      .text_size(11).font_medium().text_color(color).items_center()
      .tooltip(`${c.done} of ${c.total} steps in Progress ticked`)
      .child(svg("mods/board/check.svg").size(11).flex_none())
      .child(`${c.done}/${c.total}`);
  }

  // Formatted Markdown: headings, checkboxes, lists, clickable links. HTML shows as text
  // (agents write things like <id> in prose).
  markdown(id, text, task) {
    return TextView.markdown(id, text).w_full().raw_html(false)
      .on_link_click((url, cx) => this.openLink(url, task, cx));
  }

  // The agent's "### Result" block, in Review's color.
  resultBox(text, task, t, id, { muted = false } = {}) {
    const c = muted ? t.muted : reviewColor(t);
    return v_flex().w_full().gap(3).px(8).py(6).rounded(6).bg(c + "1a")
      .child(div().text_size(10).font_semibold().text_color(c).child("RESULT"))
      .child(div().w_full().text_size(12).text_color(muted ? t.muted : t.foreground).child(this.markdown(id, text, task)));
  }

  // ---------- dragging a card to another column ----------

  agentWorksNote() {
    notify({ title: "An agent is working on this task", body: "Wait until it stops, then move the card.", level: "warning", timeout: 4000 });
  }

  // The left button went down on a card. Only remembers it: no redraw until the pointer really moves.
  startDrag(task, states, e) {
    if (this.open || this.reviewMode || !e?.position) return;
    this.drag = {
      id: task.id, from: task.column, x: e.position.x, y: e.position.y,
      moved: false, over: null, blocked: this.kindOf(task, states) === "working",
    };
  }

  // Every pointer move in the window: cheap unless a drag is on; redraws only when it starts.
  dragMove(e, cx) {
    const d = this.drag;
    if (!d) return;
    // The button is no longer held (let go outside the window, say): the drag is over.
    if (e.pressed_button !== "left") {
      this.drag = null;
      if (d.moved) { this.dragEndedAt = Date.now(); cx.notify(); }
      return;
    }
    if (d.moved) return;
    if (Math.hypot(e.position.x - d.x, e.position.y - d.y) < 6) return;
    if (d.blocked) {
      // An agent works on it: the card stays where it is.
      this.drag = null;
      this.dragEndedAt = Date.now();
      this.agentWorksNote();
      return;
    }
    d.moved = true;
    d.over = d.from;
    cx.notify();
  }

  // The left button was let go anywhere in the window: the only place that decides where the card goes.
  endDrag(cx) {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (!d.moved) return;
    this.dragEndedAt = Date.now();
    const task = this.tasks.find((x) => x.id === d.id);
    if (task && d.over && d.over !== task.column) {
      // The agent may have started working on it meanwhile.
      if (this.kindOf(task, this.agentStates()) === "working") this.agentWorksNote();
      else this.setColumn(task, d.over, cx);
    }
    cx.notify();
  }

  key(e, cx) {
    // Esc while a card is dragged: the drag is cancelled, nothing moves.
    if (e.key === "escape" && this.drag) {
      this.drag = null;
      this.dragEndedAt = Date.now();
      cx.stop_propagation();
      cx.notify();
      return;
    }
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
      return;
    }
    // Board keys: only while the board itself has the keyboard (not a text field), no modifiers.
    const mods = e.modifiers ?? {};
    if (this.open || !this.handle.is_focused() || mods.control || mods.alt || mods.platform) return;
    const task = this.tasks.find((x) => x.id === this.sel);
    const k = e.key;
    if (k === "j" || k === "down") this.moveSel(1, cx);
    else if (k === "k" || k === "up") this.moveSel(-1, cx);
    else if (k === "f") this.setFocusMode(!this.focusMode, cx);
    else if (k === "escape" && this.focusMode) this.setFocusMode(false, cx);
    else if (k === "r") this.setReviewMode(!this.reviewMode, cx);
    else if (k === "escape" && this.reviewMode) this.setReviewMode(false, cx);
    // X: the card in or out of the run; Esc drops the whole pick.
    else if (k === "x" && task && task.column === "todo" && !task.queued) this.togglePick(task, cx);
    // P: the card's priority, medium -> high -> low -> none -> medium.
    else if (k === "p" && task && task.column !== "done") this.setPriority(task, PRIORITY_CYCLE[priorityOf(task)], cx);
    else if (k === "escape" && this.pickedTasks().length) { this.picked = []; cx.notify(); }
    else if (k === "enter" && task) {
      if (task.agent && task.column !== "done" && this.kindOf(task, this.agentStates()) !== "lost") this.goToAgent(task, cx);
      else this.openDetail(task, cx);
    } else if (k === "o" && task) this.openDetail(task, cx);
    else return;
    cx.stop_propagation();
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

  // A round filter chip; `color`: a project's dot, `alert`: a yellow dot (someone there needs you).
  chip(id, label, count, on, t, action, { color = null, alert = false } = {}) {
    return h_flex().id(id).h(26).px(10).gap(6).flex_none().items_center().rounded(13).border_1()
      .border_color(on ? t.accent : t.border).when(on, (el) => el.bg(t.selected))
      .text_size(12).text_color(on ? t.foreground : t.muted).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .when(Boolean(color), (el) => el.child(div().size(7).flex_none().rounded(4).bg(color)))
      .child(label)
      .when(count != null, (el) => el.child(div().text_color(t.dim).child(String(count))))
      .when(alert, (el) => el.child(div().size(6).flex_none().rounded(3).bg(t.blocked)));
  }

  // In Review mode, in place of the project chips: what is shown and the way back.
  reviewBar(t, count) {
    const rc = reviewColor(t);
    return h_flex().w_full().gap(8).px(10).py(8).flex_none().items_center().rounded(8)
      .border_1().border_color(rc + "66").bg(rc + "14")
      .child(div().size(8).flex_none().rounded(4).bg(rc))
      .child(div().flex_1().min_w(0).whitespace_normal().text_size(12.5).text_color(t.foreground)
        .child(count ? `Everything in Review: ${count} task${count === 1 ? "" : "s"}, all projects` : "Nothing in Review right now"))
      .child(this.pillButton("review-back", "chevron-left", "Whole board", t, (cx) => this.setReviewMode(false, cx)));
  }

  // "Project: All · agent-configs 3 · ... · No project": open tasks in each,
  // a yellow dot where an agent waits for the person.
  filterRow(t, states) {
    const openIn = (p) => this.tasks.filter((x) => x.column !== "done" && (p == null || x.project === p)).length;
    const waitsIn = (p) => this.tasks.some((x) => (p == null || x.project === p) && needsYou(this.kindOf(x, states)));
    const showNone = this.filter === "" || this.tasks.some((x) => !x.project);
    return h_flex().w_full().gap(6).flex_wrap().items_center().flex_none()
      .child(div().text_size(12).text_color(t.dim).child("Project:"))
      .child(this.chip("f-all", "All", openIn(null), this.filter == null, t, (cx) => this.setFilter(null, cx), { alert: waitsIn(null) }))
      .children(this.projects().map((p) => this.chip(`f-p-${p}`, p, openIn(p), this.filter === p, t, (cx) => this.setFilter(p, cx),
        { color: projectColor(p, t), alert: waitsIn(p) })))
      .when(showNone, (el) => el.child(this.chip("f-none", "No project", openIn(""), this.filter === "", t, (cx) => this.setFilter("", cx), { alert: waitsIn("") })))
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

  // A project's name in its color.
  projectBadge(name, t) {
    const c = projectColor(name, t);
    return h_flex().flex_none().max_w(160).h(18).px(6).gap(5).rounded(4).bg(c + "1f").text_size(11).text_color(c)
      .items_center().child(div().size(6).flex_none().rounded(3).bg(c)).child(div().min_w(0).truncate().child(name));
  }

  // A card state's color: waits for you, to review, works; null for the rest.
  kindColor(kind, t) {
    return kind === "you" ? t.blocked : kind === "lost" ? lostColor(t) : kind === "review" || kind === "check" || kind === "plan" ? reviewColor(t) : kind === "working" ? t.working : null;
  }

  // In progress with its agent gone: what happened, and the two ways on.
  lostBox(task, state, t, idp) {
    const c = lostColor(t);
    const why = state.status === "exited"
      ? `The agent in ${state.address} has quit (its shell is still open).`
      : `Its terminal (${state.address}) was closed.`;
    return v_flex().w_full().gap(6).px(8).py(6).rounded(6).bg(c + "1a")
      .child(div().text_size(10).font_semibold().text_color(c).child("NOBODY WORKS ON IT"))
      .child(div().w_full().whitespace_normal().text_size(12).text_color(t.foreground)
        .child(`${why} The task file and its Progress are kept: continue with an agent, or put it back in To do.`))
      .child(h_flex().w_full().gap(6).items_center().flex_wrap()
        .child(this.continueButton(task, t, `${idp}-cont`))
        .child(this.pillButton(`${idp}-todo`, "chevron-left", "Back to To do", t, (cx) => this.setColumn(task, "todo", cx))));
  }

  continueButton(task, t, id) {
    return h_flex().id(id).h(26).px(9).gap(5).flex_none().items_center().rounded(6)
      .bg(lostColor(t)).text_color(t.background).text_size(12).font_medium().cursor_pointer()
      .hover((s) => s.opacity(0.88))
      .tooltip("A new agent (or its earlier conversation, if it's still there) goes on from the task file and its Progress")
      .on_click((_e, cx) => { cx.stop_propagation(); this.sel = task.id; this.openContinue(task); })
      .child(svg("mods/board/play.svg").size(12))
      .child("Continue with…");
  }

  // "Continue with…": the start window in continue mode; tasks queued for the gone agent go along.
  openContinue(task) {
    const more = task.agent ? this.queueOf(task.agent) : [];
    this.openStartMenu(task, this.startTarget(task), more, true);
  }

  // Takes every task out of an agent's queue (its agent is gone).
  unqueueAll(address, cx) {
    const line = this.queueOf(address);
    for (const x of line) x.queued = "";
    cx.notify();
    this.act(cx, async () => {
      for (const x of line) await this.update(x.id, (t) => { if (t.queued === address) t.queued = ""; });
    });
  }

  // A queue whose agent is gone never moves on: said once per agent (one board copy says it).
  warnLostQueues() {
    if (checking()) return;
    const queued = new Map();
    for (const x of this.tasks) if (x.column === "todo" && x.queued) queued.set(x.queued, (queued.get(x.queued) ?? 0) + 1);
    const said = shared(LOST_QUEUES) ?? {};
    const live = new Set(liveAgents().map((a) => a.address));
    const all = terminals();
    const quit = quitAddresses(all);
    const now = Date.now();
    const next = {};
    for (const [address, n] of queued) {
      if (live.has(address)) continue;
      // A session started a moment ago hasn't said it's an agent yet.
      const term = all.find((x) => x.address === address);
      if (term && now - (Number(term.created_ms) || 0) < 120000) continue;
      next[address] = true;
      if (said[address]) continue;
      notify({
        title: `Queue stopped: ${address} ${quit.has(address) ? "has quit" : "was closed"}`,
        body: `${n} task${n === 1 ? "" : "s"} wait${n === 1 ? "s" : ""} for an agent that is gone. On the board: ▷ on the first gives them to another agent, × takes them out of the queue.`,
        level: "warning",
        timeout: 12000,
      });
    }
    const keys = (o) => Object.keys(o).sort().join(" ");
    if (keys(next) !== keys(said)) setShared(LOST_QUEUES, next);
  }

  // The agent's line on a card or in an opened task: icon, what it's doing, for how long.
  // `shown`: the card's state (a task in Review shows "review it" whatever its agent's own word).
  agentLine(state, t, shown = null) {
    const kind = state.kind === "gone" ? "gone" : shown ?? state.kind;
    const color = this.kindColor(shown === "lost" ? "lost" : kind, t) ?? t.dim;
    const word = kind === "gone" ? (state.status === "exited" ? "agent exited" : STATE_TEXT.gone)
      : state.status === "starting" ? "starting" : STATE_TEXT[kind];
    const time = state.since && kind !== "gone" ? dur(Date.now() - state.since) : null;
    return h_flex().w_full().gap(6).items_center().text_size(11.5)
      .child(state.program?.icon ? agentIcon(state.program, 13, t.muted) : svg("mods/board/terminal.svg").size(13).flex_none().text_color(t.dim))
      .when(kind === "working", (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(11).flex_none().text_color(t.working).spin(900)))
      .when(kind === "you", (el) => el.child(div().size(7).flex_none().rounded(4).bg(t.blocked)
        .loop("opacity", { from: 0.35, to: 1, period: 1200 })))
      .child(div().flex_none().text_color(color).font_medium().child(time ? `${word} · ${time}` : word))
      .child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(state.address));
  }

  // What the agent asks, read off its screen.
  askBox(state, t) {
    const q = this.asks[state.address];
    return v_flex().w_full().gap(2).px(8).py(6).rounded(6).bg(t.blocked + "1a")
      .child(div().text_size(10).font_semibold().text_color(t.blocked).child("ASKS YOU"))
      .child(div().w_full().whitespace_normal().text_size(12).text_color(t.foreground)
        .child(q || "It waits for your answer: open its terminal to see what it asks."));
  }

  // "Answer" (it waits for you) or a terminal icon (go to it).
  agentButton(task, state, t, id) {
    if (!state || state.status === "gone") return null;
    if (state.kind === "you") {
      return h_flex().id(id).h(26).px(9).gap(5).flex_none().items_center().rounded(6)
        .bg(t.blocked).text_color(t.background).text_size(12).font_medium().cursor_pointer()
        .hover((s) => s.opacity(0.88))
        .tooltip("Show its terminal beside the board")
        .on_click((_e, cx) => { cx.stop_propagation(); this.sel = task.id; this.goToAgent(task, cx); })
        .child(svg("mods/board/reply.svg").size(13))
        .child("Answer");
    }
    return this.iconButton(id, "terminal", t, null, (cx) => { this.sel = task.id; this.goToAgent(task, cx); }, "Go to agent");
  }

  // "queued for Claude Code · #2 in line · after its turn" on a To do task, with × to take it out.
  queueLine(task, t, id) {
    const quit = quitAddresses();
    const a = liveAgents(quit).find((x) => x.address === task.queued);
    const line = this.queueOf(task.queued);
    const at = line.findIndex((x) => x.id === task.id);
    // The queue moves on a clear signal only: the task before it left In progress.
    const holding = this.tasks.find((x) => x.column === "doing" && x.agent === task.queued);
    const when = !a ? `agent ${quit.has(task.queued) ? "quit" : "closed"}: take it out, start it again`
      : at > 0 ? `after Queue ${at}`
        : holding ? "after its task in progress is marked finished (goes to Review)"
          : a.status === "blocked" ? "after it gets your answer"
            : !isFree(a) ? "after its turn" : "sending…";
    return h_flex().w_full().gap(4).items_center().text_size(11.5)
      .child(a?.program?.icon ? agentIcon(a.program, 13, t.muted) : svg("mods/board/terminal.svg").size(13).flex_none().text_color(t.dim))
      .child(div().min_w(0).truncate().font_medium().text_color(a ? t.accent : t.dim).child(`for ${a ? agentLabel(a) : task.queued}`))
      .child(div().id(`${id}-when`).flex_1().min_w(0).truncate().text_color(t.dim).tooltip(when)
        .child([a ? task.queued : null, when].filter(Boolean).join(" · ")))
      .when(at > 0, (el) => el.child(this.iconButton(`${id}-up`, "chevron-up", t, null, (cx) => this.moveQueued(task, -1, cx), "Earlier in the queue")))
      .when(at >= 0 && at < line.length - 1, (el) => el.child(this.iconButton(`${id}-down`, "chevron-down", t, null, (cx) => this.moveQueued(task, 1, cx), "Later in the queue")))
      // Its agent is gone: the whole queue goes to another agent, in its order (from the first card).
      .when(!a && at === 0 && line.length > 1, (el) => el.child(this.iconButton(`${id}-give`, "play", t, null,
        () => this.openStartMenu(line[0], this.startTarget(line[0]), line.slice(1)),
        `Give ${line.length === 1 ? "it" : `these ${line.length}`} to another agent…`)))
      .when(!a && at === 0 && line.length > 1, (el) => el.child(this.iconButton(`${id}-all`, "x", t, t.blocked,
        (cx) => this.unqueueAll(task.queued, cx), `Take all ${line.length} out of the queue`)))
      .when(Boolean(a) || at !== 0 || line.length === 1, (el) => el.child(this.iconButton(id, "x", t, t.blocked, (cx) => this.unqueue(task, cx), "Take it out of the queue")));
  }

  // A task's priority, and the way to change it: a click opens a dropdown (High, Medium, Low, No priority).
  // Each priority is a pill in its color; without one, a quiet flag. `big`: the opened task's.
  priorityButton(task, t, id, big = false) {
    const p = priorityOf(task);
    const def = priorityDef(p);
    const open = (_e, cx) => { cx.stop_propagation(); this.openPriorityMenu(task); };
    const none = p === "none";
    if (none && !big) return this.iconButton(id, def.icon, t, null, () => this.openPriorityMenu(task), "No priority · click to choose");
    const c = none ? t.muted : priorityColor(p, t);
    return h_flex().id(id).h(big ? 26 : 18).px(big ? 9 : 6).gap(big ? 6 : 3).flex_none().items_center().rounded(big ? 6 : 4)
      .when(!none, (el) => el.bg(c + "26"))
      .when(big, (el) => el.border_1().border_color(none ? t.border : c + "80"))
      .text_size(big ? 12 : 11).font_semibold().text_color(c).cursor_pointer()
      .hover((s) => s.bg(none ? t.hover : c + "40"))
      .tooltip(`Priority: ${def.title} · click to change`)
      .on_click(open)
      .child(svg(`mods/board/${def.icon}.svg`).size(big ? 13 : 12).flex_none())
      .child(def.title)
      .child(svg("mods/board/chevron-down.svg").size(big ? 12 : 10).flex_none());
  }

  // The dropdown under a priority pill: the board mod itself, as a popup (props.priorityMenu).
  openPriorityMenu(task) {
    openOverlay({
      mod: "board",
      kind: "popup",
      width: 190,
      height: 144,
      props: { priorityMenu: { id: task.id, file: this.path(task.id), current: priorityOf(task) } },
    });
  }

  // A priority picked in the dropdown: written into the task's file (the board shows it from there).
  pickPriority(priority, cx) {
    if (this.saving) return;
    this.saving = true;
    const m = props().priorityMenu;
    const overlay = props().overlay;
    cx.spawn(async () => {
      const file = await taskFile(m.id, m.file);
      let same = false;
      const ok = await writeTask(file, m.id, (t) => {
        if (priorityOf(t) === priority) { same = true; return false; }
        t.priority = priority;
      });
      if (!ok && !same) notify({ title: "Couldn't save the priority", body: shownPath(file), level: "warning", timeout: 5000 });
      closeOverlay(overlay);
    });
  }

  priorityMenu(t) {
    const m = props().priorityMenu;
    const row = (p) => {
      const c = p.id === "none" ? t.muted : priorityColor(p.id, t);
      return h_flex().id(`prio-pick-${p.id}`).h(30).px(8).gap(8).rounded(6).flex_none().items_center()
        .cursor_pointer().hover((el) => el.bg(t.hover))
        .on_click((_e, cx) => this.pickPriority(p.id, cx))
        .child(svg(`mods/board/${p.icon}.svg`).size(14).flex_none().text_color(c))
        .child(div().flex_1().min_w(0).truncate().font_medium().text_color(c).child(p.title))
        .when(m.current === p.id, (el) => el.child(svg("mods/board/check.svg").size(13).flex_none().text_color(t.foreground)));
    };
    return v_flex().w_full().p(5).bg(t.popover).text_size(12.8)
      .children(PRIORITIES.map(row))
      .child(div().h(1).mx(6).my(3).flex_none().bg(t.border))
      .child(row(NO_PRIORITY));
  }

  // "Queue 2": a task's place in a run. `planned`: ticked, not handed to an agent yet (outlined).
  queueBadge(n, planned, t) {
    return div().flex_none().h(18).px(6).rounded(4).border_1().border_color(planned ? t.accent : "#00000000")
      .when(!planned, (el) => el.bg(t.accent + "26"))
      .text_size(11).font_semibold().text_color(t.accent).flex().items_center().child(`Queue ${n}`);
  }

  // The tick on a To do card: in or out of the run.
  pickBox(task, on, t) {
    return div().id(`tick-${task.id}`).size(18).mt(1).flex().flex_none().items_center().justify_center().rounded(5)
      .border_1().border_color(on ? t.accent : t.input).when(on, (el) => el.bg(t.accent).text_color(t.accent_foreground ?? t.background))
      .cursor_pointer().hover((s) => s.border_color(t.accent))
      .tooltip(on ? "Picked for the run: click to take it out" : "Pick for a run: picked tasks go to one agent, one by one, in the order picked")
      .on_click((_e, cx) => { cx.stop_propagation(); this.sel = task.id; this.togglePick(task, cx); })
      .when(on, (el) => el.child(svg("mods/board/check.svg").size(12)));
  }

  // On a task in progress with a queue behind it: how many wait, and what moves them.
  holdLine(kind, behind, t) {
    const tasks = `${behind} task${behind === 1 ? "" : "s"}`;
    if (kind === "check") {
      return v_flex().w_full().gap(2).px(8).py(6).rounded(6).bg(t.blocked + "1a")
        .child(div().text_size(10).font_semibold().text_color(t.blocked).child("QUEUE WAITS"))
        .child(div().w_full().whitespace_normal().text_size(12).text_color(t.foreground)
          .child(`The agent stopped without marking this task finished, so ${tasks} behind it wait${behind === 1 ? "s" : ""}. Answer it, or press Review if the task is done.`));
    }
    return div().w_full().whitespace_normal().text_size(11.5).text_color(t.dim)
      .child(kind === "gone" || kind === "lost" ? `${tasks} queued behind it · Continue with… gives them to the same agent`
        : `${tasks} queued behind it · the next starts when this one goes to Review`);
  }

  // The bar under the columns while tasks are ticked: what will run, and the button that runs it.
  runBar(list, t) {
    const why = this.runBlock(list);
    const order = list.map((x, i) => `${i + 1}. ${x.title}`).join("   ");
    return h_flex().w_full().flex_none().gap(8).px(12).py(8).rounded(8).border_1().border_color(t.accent).bg(t.selected).items_center()
      .child(div().flex_none().text_size(13).font_medium().child(`${list.length} picked`))
      .child(div().id("run-order").flex_1().min_w(0).truncate().text_size(11.5).text_color(why ? t.blocked : t.dim).tooltip(why ?? order)
        .child(why ?? `One agent does them one by one: ${order}`))
      .child(this.pillButton("run-clear", "x", "Clear", t, (cx) => { this.picked = []; cx.notify(); }))
      .child(h_flex().id("run-picked").h(26).px(10).gap(6).flex_none().items_center().rounded(6).text_size(12).font_medium()
        .when(!why, (el) => el.bg(t.solid).text_color(t.solid_foreground).cursor_pointer()
          .hover((s) => s.opacity(0.88))
          .tooltip("The first task starts now; each next one when the one before is marked finished (goes to Review)")
          .on_click((_e, cx) => { cx.stop_propagation(); this.runPicked(cx); }))
        .when(Boolean(why), (el) => el.bg(t.raised).text_color(t.dim).tooltip(why))
        .child(svg("mods/board/play.svg").size(12))
        .child("Run one by one with…"));
  }

  archiveButton(task, t, id) {
    if (this.armed !== `arch-${task.id}`) {
      return this.iconButton(id, "archive", t, null, (cx) => this.arm(`arch-${task.id}`, cx), "Archive (moves the file to board/archive)");
    }
    return h_flex().id(id).h(26).px(8).gap(4).flex_none().items_center().rounded(6)
      .bg(t.hover).text_size(12).text_color(t.foreground).cursor_pointer()
      .on_click((_e, cx) => { cx.stop_propagation(); this.archive(task, cx); })
      .child(svg("mods/board/archive.svg").size(13))
      .child("Archive?");
  }

  // A solid button in a color: the move that's next for the person.
  solidButton(id, icon, label, color, t, action, tip = null) {
    return h_flex().id(id).h(26).px(9).gap(5).flex_none().items_center().rounded(6)
      .bg(color).text_color(t.background).text_size(12).font_medium().cursor_pointer()
      .hover((s) => s.opacity(0.88))
      .when(Boolean(tip), (el) => el.tooltip(tip))
      .on_click((_e, cx) => { cx.stop_propagation(); action(cx); })
      .child(svg(`mods/board/${icon}.svg`).size(13))
      .child(label);
  }

  // ---------- the plan before the work (Refine) ----------

  // "Refine…": the start window, but the chosen agent only makes the plan.
  openRefine(task, cx) {
    if (this.open === task.id) this.saveDetail(cx);
    this.sel = task.id;
    this.openStartMenu(task, this.startTarget(task), [], false, { refine: true });
  }

  // Can a plan be made now: a place for a new session, or a free agent of the task's project.
  refineOn(task) {
    const key = oneLine(task.project).toLowerCase();
    const target = this.memo(`target:${key}`, () => this.startTarget(task));
    return Boolean(target) || this.memo(`free:${key}`, () => agentChoices(null, task.project, this.registry).some(isFree));
  }

  // "Refine…" (To do tasks nobody works on, not queued). `compact`: the card's icon, only while it has no plan.
  refineButton(task, t, id, compact = false) {
    if (task.column !== "todo" || task.queued || task.agent) return null;
    if (compact && task.refine) return null;
    const on = this.refineOn(task);
    const tip = "An agent prepares the task before the work: Goal, Steps, Done when, Needs from you, its questions to you, " +
      "and subtasks for a big task. It changes nothing in the project; you approve the plan, then Start.";
    const why = !oneLine(task.project) ? "Give the task a project first"
      : `No free agent of "${task.project}", and no open space or saved folder for it: set its folder with + Project`;
    if (compact) return on ? this.iconButton(id, "refine", t, t.accent, (cx) => this.openRefine(task, cx), `Refine… ${tip}`) : null;
    return h_flex().id(id).h(26).px(9).gap(5).flex_none().items_center().rounded(6).border_1().border_color(t.border).text_size(12)
      .when(on, (el) => el.text_color(t.muted).cursor_pointer().tooltip(tip)
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { cx.stop_propagation(); this.openRefine(task, cx); }))
      .when(!on, (el) => el.text_color(t.dim).tooltip(why))
      .child(svg("mods/board/refine.svg").size(13))
      .child(task.refine ? "Refine again…" : "Refine…");
  }

  approvePlan(task, cx) {
    task.refine = "approved"; // at once on screen; the file follows
    cx.notify();
    this.act(cx, () => this.update(task.id, (t) => { if (t.refine) t.refine = "approved"; }));
  }

  // The person's answer about the plan, typed into the planning agent's session; the plan is "working" again.
  sendReply(task, cx) {
    const text = oneLine(this.replyInput.value());
    if (!text) return;
    const address = planningAgent(task);
    const a = address ? liveAgents().find((x) => x.address === address) : null;
    if (!a) {
      return notify({ title: "The planning agent is gone", body: "Write your answers into the plan (Needs from you), then Refine again.", level: "warning", timeout: 7000 });
    }
    this.replyInput.set_value("");
    const message = replyMessage(this.displayPath(task.id), text);
    // At once on screen: "making a plan" until its turn ends (started: a free agent isn't "stopped" yet).
    task.refine = "working";
    task.started = Date.now();
    cx.notify();
    this.act(cx, async () => {
      await this.update(task.id, (t) => {
        if (!inPlanning(t)) return;
        t.refine = "working";
        t.started = task.started;
      });
      let sent = false;
      try { sent = (await hc(["send", address, message])).code === 0; } catch {}
      notify(sent ? { title: `Sent to ${agentLabel(a)} (${address})`, body: "It updates the plan.", level: "success", timeout: 3000 }
        : { title: `${agentLabel(a)} didn't get it`, body: a.status === "blocked" ? "It waits for something in its terminal: open it first." : `Paste this to it: ${message}`, level: "warning", timeout: 15000 });
    });
  }

  // A plan being made or waiting for the person, on a card or (full) in the opened task. `kind`: planKind.
  planBox(task, kind, state, t, idp, full = false) {
    const questions = derived(task).questions;
    const blocked = state?.kind === "you";
    const gone = !state || state.kind === "gone";
    const unfinished = making(task) && kind === "plan";
    const studying = task.refine === "studying";
    const c = kind === "you" ? t.blocked : kind === "working" ? t.working : reviewColor(t);
    const head = kind === "working" ? (state?.status === "starting" ? "STARTING THE PLANNER" : studying ? "STUDYING THE TASK" : "MAKING A PLAN")
      : blocked ? "PLANNING · IT WAITS FOR YOU"
        : questions.length ? `PLAN · ${questions.length} QUESTION${questions.length === 1 ? "" : "S"} FOR YOU`
          : unfinished ? "PLAN NOT FINISHED" : "PLAN READY";
    const text = kind === "working" ? (full ? (studying
      ? "The agent reads the task and studies what it touches: the project's files and rules, links, related tasks. Then it writes the plan. Nothing changes in the project."
      : "The agent writes the plan into the description: what it found, the steps, the checks, its questions. Nothing changes in the project.") : null)
      : blocked ? (this.asks[state.address] || "It waits for something in its terminal: open it to see.")
        : questions.length ? (full ? "Answer below (it goes to the agent, which updates the plan), or write the answers into the plan yourself." : null)
          : unfinished ? (gone ? `The planning agent ${state?.status === "exited" ? "quit" : "is gone"} before it said the plan is ready. Read the description: approve it, or refine again.`
            : "The agent stopped without saying the plan is ready. Read it: approve it, or answer the agent.")
            : full ? "Read the plan below. Approve it, then Start; or tell the agent what to change." : null;
    const shown = full ? questions : questions.slice(0, 3);
    const open = (cx) => { this.sel = task.id; this.openDetail(task, cx); };
    const approve = (cx) => this.approvePlan(task, cx);
    const buttons = [];
    if (blocked) buttons.push(this.agentButton(task, state, t, `${idp}-answer`));
    else if (questions.length && !full) buttons.push(this.solidButton(`${idp}-answer`, "reply", "Answer", t.blocked, t, open, "Open the plan: its questions and the answer field"));
    if (kind === "plan" || (full && kind === "you")) {
      buttons.push(kind === "plan"
        ? this.solidButton(`${idp}-approve`, "check", "Approve plan", reviewColor(t), t, approve, "The plan is good: Start with… runs it")
        : this.pillButton(`${idp}-approve`, "check", "Approve anyway", t, approve));
    }
    if (!full && kind === "plan") buttons.push(this.pillButton(`${idp}-open`, "chevron-right", "Open plan", t, open));
    return v_flex().w_full().gap(5).px(8).py(6).rounded(6).bg(c + "1a")
      .child(h_flex().w_full().gap(6).items_center()
        .when(kind === "working", (el) => el.child(svg("mods/workspace-chrome/spinner.svg").size(11).flex_none().text_color(t.working).spin(900)))
        .when(blocked, (el) => el.child(div().size(7).flex_none().rounded(4).bg(t.blocked).loop("opacity", { from: 0.35, to: 1, period: 1200 })))
        .child(div().flex_none().text_size(10).font_semibold().text_color(c).child(head))
        .child(div().flex_1().min_w(0).truncate().text_size(11).text_color(t.dim)
          .child([gone ? null : state.address, !gone && state.since ? dur(Date.now() - state.since) : null].filter(Boolean).join(" · "))))
      .when(shown.length > 0, (el) => el.child(v_flex().w_full().gap(2).children(shown.map((q, i) => h_flex().w_full().gap(6).items_start()
        .child(div().flex_none().text_size(12).text_color(c).child(`${i + 1}.`))
        .child(div().flex_1().min_w(0).whitespace_normal().text_size(12).text_color(t.foreground).child(q))))))
      .when(questions.length > shown.length, (el) => el.child(div().text_size(11.5).text_color(t.dim).child(`…and ${questions.length - shown.length} more`)))
      .when(Boolean(text), (el) => el.child(div().w_full().whitespace_normal().text_size(12).text_color(t.foreground).child(text)))
      .when(buttons.length > 0, (el) => el.child(h_flex().w_full().gap(6).items_center().flex_wrap().children(buttons)));
  }

  // The opened task's plan: the box, the answer field while its agent is there; an approved plan: what's next.
  planPanel(task, kind, state, t) {
    if (!inPlanning(task)) {
      const left = this.runnableKids(task).length;
      const planner = task.planner && liveAgents().find((a) => a.address === task.planner);
      return v_flex().w_full().gap(6).px(10).py(8).flex_none().rounded(8).border_1().border_color(t.done + "66").bg(t.done + "14")
        .child(h_flex().w_full().gap(6).items_center()
          .child(svg("mods/board/check.svg").size(12).flex_none().text_color(t.done))
          .child(div().flex_none().text_size(10).font_semibold().text_color(t.done).child("PLAN APPROVED")))
        .child(div().w_full().whitespace_normal().text_size(12).text_color(t.foreground)
          .child((left ? `Run its ${left} subtask${left === 1 ? "" : "s"} one by one, or start the whole task. ` : "Start it: the agent follows the steps and goes through the checks before it finishes. ") +
            (planner ? `The session that made the plan (${planner.address}) is offered first.` : "")))
        .child(h_flex().w_full().gap(6).items_center().flex_wrap()
          .when(left > 0, (el) => el.child(this.solidButton("plan-run", "play", left > 1 ? `Run ${left} subtasks one by one with…` : "Start the subtask with…",
            t.solid, t, (cx) => this.runSubtasks(task, cx))))
          .child(this.startButton(task, t, "plan-start")));
    }
    const live = state && state.kind !== "gone" && state.kind !== "you";
    return v_flex().w_full().gap(6).flex_none()
      .child(this.planBox(task, kind, state, t, "plan-open", true))
      .when(Boolean(live), (el) => el.child(h_flex().w_full().gap(6).items_center()
        .child(Input.new(this.replyInput).flex_1().h(32).px(10).rounded(8).border_1().border_color(t.input)
          .bg(t.background).text_size(12.5).text_color(t.foreground))
        .child(this.pillButton("plan-send", "reply", "Send", t, (cx) => this.sendReply(task, cx)))
        .child(this.iconButton("plan-go", "terminal", t, null, (cx) => this.goToAgent(task, cx), "Go to the planning agent"))));
  }

  // A To do card whose plan was approved.
  planBadge(t, id) {
    return h_flex().id(id).flex_none().h(18).px(6).gap(4).rounded(4).bg(t.done + "1f").items_center()
      .text_size(11).font_medium().text_color(t.done).tooltip("Plan approved: Start with… runs it")
      .child(svg("mods/board/check.svg").size(11).flex_none())
      .child("Plan");
  }

  // ---------- subtasks ----------

  // "3 of 5 subtasks" on a task that has some.
  subtaskBadge(task, t, id) {
    const c = this.subtaskCount(task);
    if (!c.total) return null;
    const all = c.done === c.total;
    const parts = [c.done ? `${c.done} done` : null, c.review ? `${c.review} in review` : null,
      c.doing ? `${c.doing} in progress` : null, c.todo ? `${c.todo} to do` : null].filter(Boolean);
    return h_flex().id(id).flex_none().h(18).px(6).gap(4).rounded(4).bg(all ? t.done + "1f" : t.hover).items_center()
      .text_size(11).font_medium().text_color(all ? t.done : t.muted).tooltip(`Subtasks: ${parts.join(" · ")}`)
      .child(svg("mods/board/subtasks.svg").size(11).flex_none())
      .child(`${c.done} of ${c.total} subtasks`);
  }

  // A subtask's line: the task it's a part of (in the opened task a click opens that one).
  parentLine(task, t, id, clickable = false) {
    const parent = this.byId().get(task.parent);
    return h_flex().id(id).w_full().gap(5).items_center().text_size(11.5).text_color(t.dim)
      .child(svg("mods/board/subtasks.svg").size(11).flex_none())
      .child(div().flex_1().min_w(0).truncate().child(parent ? `Part of “${parent.title}”` : "Part of a task that is no longer on the board"))
      .when(clickable && Boolean(parent), (el) => el.cursor_pointer().hover((s) => s.text_color(t.foreground))
        .tooltip("Open that task")
        .on_click((_e, cx) => { cx.stop_propagation(); this.switchDetail(parent, cx); }));
  }

  // From one opened task to another (a subtask, its parent): the fields are saved first.
  switchDetail(task, cx) {
    this.saveDetail(cx);
    this.sel = task.id;
    this.openDetail(task, cx);
  }

  // Its subtasks still waiting in To do, not queued: what "Run … one by one" gives an agent.
  runnableKids(task) {
    return (this.kids().get(task.id) ?? []).filter((x) => x.column === "todo" && !x.queued && !x.agent);
  }

  // The subtasks as a run: one agent does them one by one (the session that made the plan first).
  runSubtasks(task, cx) {
    const list = this.runnableKids(task);
    if (!list.length) return;
    const why = this.runBlock(list);
    if (why) return notify({ title: "Can't run these", body: why, level: "warning", timeout: 5000 });
    if (this.open === task.id) this.saveDetail(cx);
    this.openStartMenu(list[0], this.startTarget(list[0]), list.slice(1), workedOn(list[0]), { planner: task.planner || null });
  }

  // The opened task's subtasks, in their order, each with where it is; a click opens it.
  subtaskList(task, t) {
    const list = this.kids().get(task.id) ?? [];
    const c = this.subtaskCount(task);
    return v_flex().w_full().gap(4).flex_none()
      .child(h_flex().w_full().gap(8).items_center()
        .child(div().flex_none().text_size(11.5).font_medium().text_color(t.dim).child("Subtasks"))
        .child(this.subtaskBadge(task, t, "kids-count") ?? div()))
      .child(v_flex().w_full().gap(1).p(4).rounded(8).border_1().border_color(t.border).bg(t.chrome)
        .children(list.map((x, i) => {
          const col = COLUMNS.find((cc) => cc.id === x.column);
          const finished = x.column === "done";
          return h_flex().id(`kid-${x.id}`).w_full().h(28).px(6).gap(8).items_center().rounded(6).cursor_pointer()
            .hover((s) => s.bg(t.hover))
            .on_click((_e, cx) => this.switchDetail(x, cx))
            .child(div().flex_none().w(18).text_size(11.5).text_color(t.dim).child(`${i + 1}.`))
            .child(div().size(7).flex_none().rounded(4).bg(t[col?.dot] ?? t.muted))
            .child(div().flex_1().min_w(0).truncate().text_size(12.5).text_color(finished ? t.muted : t.foreground)
              .when(finished, (el) => el.line_through()).child(x.title))
            .child(div().flex_none().text_size(11).text_color(t.dim).child(x.queued ? "queued" : col?.title ?? ""));
        }))
        .when(c.total > list.length, (el) => el.child(div().px(6).py(3).text_size(11.5).text_color(t.dim)
          .child(`+ ${c.total - list.length} done and archived`))));
  }

  // "Edit" on a plan: the description becomes a text field (with what the file says now, if untouched).
  editDescription(cx) {
    this.descEditing = true;
    this.descInput.focus();
    cx.notify();
  }

  stopEditingDescription(cx) {
    this.saveDetail(cx);
    this.descEditing = false;
    this.handle.focus();
    cx.notify();
  }

  card(task, col, t, states) {
    const ci = COLUMN_IDS.indexOf(col.id);
    const done = col.id === "done";
    const state = states.get(task.id) ?? null;
    const kind = this.kindOf(task, states);
    // Its plan is being made or waits for the person: the plan box takes the agent's place.
    const planMode = inPlanning(task);
    // Worked out once per task text (derived), not on every draw.
    const info = derived(task);
    const preview = info.preview;
    const lastProgress = info.lastProgress;
    // In Review (and Done) the card shows the agent's "### Result" block instead.
    const result = col.id === "review" || done ? info.result : "";
    const count = info.count;
    // A solid button: the move that's next for the person.
    const solid = (label, icon, color, column) => h_flex().id(`fwd-${task.id}`).h(26).px(9).gap(5).flex_none().items_center()
      .rounded(6).bg(color).text_color(t.background).text_size(12).font_medium().cursor_pointer()
      .hover((s) => s.opacity(0.88))
      .on_click((_e, cx) => { cx.stop_propagation(); this.setColumn(task, column, cx); })
      .child(svg(`mods/board/${icon}.svg`).size(13)).child(label);
    const forward = col.id === "todo"
      ? this.pillButton(`fwd-${task.id}`, "chevron-right", "Start", t, (cx) => this.setColumn(task, "doing", cx))
      : col.id === "doing"
        // The agent stopped: its result goes to review.
        ? (kind === "check" ? solid("Review", "chevron-right", reviewColor(t), "review")
          : this.pillButton(`fwd-${task.id}`, "chevron-right", "Review", t, (cx) => this.setColumn(task, "review", cx)))
        : col.id === "review"
          // Reviewed and accepted: done.
          ? solid("Done", "check", t.done, "done")
          : null;
    // The bar on the left: the agent's state; without one, a high priority shows there in red.
    const prio = priorityOf(task);
    const bar = this.kindColor(kind, t) ?? (!done && prio === "high" ? priorityColor(prio, t) : null);
    const picked = this.sel === task.id;
    const faded = this.focusMode && !needsYou(kind);
    // Being dragged: stays in its place, but dimmed.
    const dragged = Boolean(this.drag?.moved) && this.drag.id === task.id;
    // A run: To do cards can be ticked ("Queue 1", "Queue 2"… in the order ticked); once handed to
    // an agent, the number is the task's place in that agent's queue.
    const pickable = col.id === "todo" && !task.queued;
    const tickAt = pickable ? this.pickedTasks().findIndex((x) => x.id === task.id) : -1;
    const queueNo = tickAt >= 0 ? tickAt + 1
      : col.id === "todo" && task.queued ? this.queueOf(task.queued).findIndex((x) => x.id === task.id) + 1 : 0;
    // Tasks waiting behind this one, in its agent's queue.
    const behind = col.id === "doing" && task.agent ? this.queueOf(task.agent).length : 0;
    const goButton = done ? null : this.agentButton(task, state, t, `go-${task.id}`);
    const startIcon = col.id === "todo" ? this.startButton(task, t, `startw-${task.id}`, true) : null;
    const refineIcon = col.id === "todo" ? this.refineButton(task, t, `refw-${task.id}`, true) : null;
    const content = v_flex().flex_1().min_w(0).gap(6).p(10)
      .child(div().w_full().flex().flex_row().gap(8)
        .when(pickable, (el) => el.child(this.pickBox(task, tickAt >= 0, t)))
        // A low priority waiting in To do steps back: its title is quieter.
        .child(div().flex_1().min_w(0).whitespace_normal().text_size(13).font_medium()
          .text_color(done || (prio === "low" && col.id === "todo") ? t.muted : t.foreground).when(done, (el) => el.line_through())
          .child(task.title))
        .when(queueNo > 0, (el) => el.child(this.queueBadge(queueNo, tickAt >= 0, t))))
      // A subtask: the task it's a part of.
      .when(Boolean(task.parent), (el) => el.child(this.parentLine(task, t, `parent-${task.id}`)))
      .when(Boolean(state) && !done && !planMode, (el) => el.child(this.agentLine(state, t, kind === "review" || kind === "lost" ? kind : null)))
      .when(kind === "you" && !planMode, (el) => el.child(this.askBox(state, t)))
      .when(planMode, (el) => el.child(this.planBox(task, kind, state, t, `plan-${task.id}`)))
      .when(kind === "lost", (el) => el.child(this.lostBox(task, state, t, `lost-${task.id}`)))
      .when(behind > 0, (el) => el.child(this.holdLine(state ? kind : "gone", behind, t)))
      .when(col.id === "todo" && Boolean(task.queued), (el) => el.child(this.queueLine(task, t, `unq-${task.id}`)))
      .when(Boolean(preview) && kind !== "you" && !result, (el) => el.child(div().w_full().truncate().text_size(12).text_color(t.dim)
        .child(preview.length > 160 ? `${preview.slice(0, 160)}…` : preview)))
      // The latest progress line, so the board shows how the work goes.
      .when(Boolean(lastProgress) && !result, (el) => el.child(div().w_full().truncate().text_size(12).text_color(t.working)
        .child(`↳ ${lastProgress.length > 160 ? `${lastProgress.slice(0, 160)}…` : lastProgress}`)))
      // What the agent did and where the result is (its links open from here).
      .when(Boolean(result) && kind !== "you", (el) => el.child(this.resultBox(shortResult(result), task, t, `result-${task.id}`, { muted: done })))
      .child(h_flex().w_full().gap(4).items_center().flex_wrap()
        .when(ci > 0, (el) => el.child(this.iconButton(`back-${task.id}`, "chevron-left", t, null, (cx) => this.setColumn(task, COLUMN_IDS[ci - 1], cx), "Move back")))
        .when(!done, (el) => el.child(this.priorityButton(task, t, `prio-${task.id}`)))
        .when(count.total > 0, (el) => el.child(this.checkBadge(count, t, `count-${task.id}`)))
        // A task split into parts: how many are done.
        .when(this.subtaskCount(task).total > 0, (el) => el.child(this.subtaskBadge(task, t, `kids-${task.id}`)))
        .when(col.id === "todo" && task.refine === "approved", (el) => el.child(this.planBadge(t, `planok-${task.id}`)))
        .when((this.filter == null || this.reviewMode) && Boolean(task.project), (el) => el.child(this.projectBadge(task.project, t)))
        .child(div().flex_1())
        // To do: a plan first (Refine), or hand it to a running agent / start a new session.
        .when(Boolean(refineIcon), (el) => el.child(refineIcon))
        .when(Boolean(startIcon), (el) => el.child(startIcon))
        // A small next task for the same agent, in its session.
        .when(!done && !planMode && Boolean(state) && state.kind !== "gone", (el) => el.child(this.iconButton(`more-${task.id}`, "plus", t, null,
          () => this.openQuickTask(task, state.address), "New task for this agent (the same session)")))
        // (A planner waiting for the person has its Answer in the plan box.)
        .when(!done && Boolean(goButton) && !(planMode && state?.kind === "you"), (el) => el.child(goButton))
        .child(this.iconButton(`copy-${task.id}`, "link", t, null, (cx) => this.copyLink(task, cx), "Copy task link for an agent"))
        .when(done, (el) => el.child(this.archiveButton(task, t, `arch-${task.id}`)))
        .child(this.deleteButton(task, t, `del-${task.id}`))
        .when(forward != null, (el) => el.child(forward)));
    // A flex row (not h_flex, which centers) so the colored bar runs the card's full height.
    return div().id(`card-${task.id}`).w_full().flex().flex_row().rounded(8).overflow_hidden()
      .bg(kind === "you" ? t.blocked + "14" : kind === "lost" ? lostColor(t) + "14" : kind === "review" || kind === "check" || kind === "plan" ? reviewColor(t) + "14" : t.raised)
      .border_1().border_color(picked || tickAt >= 0 ? t.accent : kind === "you" ? t.blocked + "66" : kind === "lost" ? lostColor(t) + "66" : t.border).cursor_pointer()
      .hover((s) => s.border_color(t.accent))
      .when(faded, (el) => el.opacity(0.25))
      .when(dragged, (el) => el.opacity(0.4))
      .when(Boolean(this.drag?.moved), (el) => el.cursor_grabbing())
      .on_mouse_down("left", (e) => this.startDrag(task, states, e))
      .on_click((_e, cx) => {
        // The click that ends a drag doesn't open the task (whichever of the two events comes first).
        if (this.drag?.moved || Date.now() - this.dragEndedAt < 400) return;
        // A click on a link in the card's result opens the link, not the task.
        if (Date.now() - this.linkAt < 600) return;
        this.sel = task.id;
        this.openDetail(task, cx);
      })
      .child(div().w(3).flex_none().bg(bar ?? "#00000000"))
      .child(content);
  }

  column(col, t, narrow, states) {
    const items = this.columnTasks(col.id, states);
    const cards = items.length
      ? items.map((task) => this.card(task, col, t, states))
      : [div().px(6).py(10).text_size(12).text_color(t.dim).child(col.empty)];
    const clearArmed = this.armed === "clear-done";
    const waiting = items.filter((x) => this.kindOf(x, states) === "you").length;
    const toReview = col.id === "review" ? items.filter((x) => this.kindOf(x, states) === "review").length : 0;
    const lost = items.filter((x) => this.kindOf(x, states) === "lost").length;
    const header = h_flex().w_full().h(28).gap(8).px(4).items_center().flex_none()
      .child(div().size(8).flex_none().rounded(4).bg(t[col.dot] ?? t.muted))
      .child(div().text_size(13).font_semibold().child(col.title))
      .child(div().text_size(12).text_color(t.dim).child(String(items.length)))
      .when(waiting > 0, (el) => el.child(div().h(18).px(6).rounded(9).bg(t.blocked).text_color(t.background)
        .text_size(11).font_semibold().flex().items_center().child(`${waiting} need${waiting === 1 ? "s" : ""} you`)))
      .when(toReview > 0, (el) => el.child(div().h(18).px(6).rounded(9).bg(reviewColor(t)).text_color(t.background)
        .text_size(11).font_semibold().flex().items_center().child(`${toReview} to review`)))
      .when(lost > 0, (el) => el.child(div().h(18).px(6).rounded(9).bg(lostColor(t)).text_color(t.background)
        .text_size(11).font_semibold().flex().items_center().child(`${lost} without agent`)))
      .child(div().flex_1())
      .when(col.id === "done" && items.length > 0, (el) => el.child(
        h_flex().id("clear-done").h(24).px(8).gap(5).items_center().rounded(6).text_size(12)
          .text_color(clearArmed ? t.foreground : t.dim).when(clearArmed, (el) => el.bg(t.hover))
          .cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
          .on_click((_e, cx) => (clearArmed ? this.archiveDone(cx) : this.arm("clear-done", cx)))
          .child(svg("mods/board/archive.svg").size(12))
          .child(clearArmed ? `Archive all ${items.length}?` : "Archive all")));
    // A card is dragged over this column (not the one it came from): it will move here when let go.
    const target = Boolean(this.drag?.moved) && this.drag.over === col.id && this.drag.from !== col.id;
    const hint = div().w_full().h(36).flex_none().flex().items_center().justify_center().rounded(8)
      .border_1().border_color(t.accent).text_size(12).font_medium().text_color(t.accent).child("Move here");
    const list = v_flex().w_full().gap(6).children(target ? [hint, ...cards] : cards);
    const box = v_flex().id(`colbox-${col.id}`).gap(8).p(8).rounded(10).bg(t.chrome).border_1().min_w(0)
      .border_color(target ? t.accent : t.border)
      .when(target, (el) => el.bg(t.accent + "14"))
      .on_mouse_move((_e, cx) => {
        const d = this.drag;
        if (d?.moved && d.over !== col.id) { d.over = col.id; cx.notify(); }
      })
      .on_hover((hovered, cx) => {
        const d = this.drag;
        if (!hovered && d && d.over === col.id) { d.over = null; cx.notify(); }
      });
    return narrow
      ? box.w_full().child(header).child(list)
      : box.flex_1().flex_basis(0).min_h(0)
          .child(header)
          .child(v_flex().id(`col-${col.id}`).flex_1().min_h(0).overflow_y_scrollbar().child(list));
  }

  // One task, opened from its card: title, description, where it is.
  detail(task, t, narrow, states) {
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
    const refineBtn = this.refineButton(task, t, "refine-open");
    const top = h_flex().w_full().gap(8).items_center().flex_none()
      .child(this.pillButton("back", "chevron-left", "Board", t, (cx) => this.closeDetail(cx)))
      .child(div().flex_1())
      .when(!narrow, (el) => el.child(status))
      .when(Boolean(refineBtn), (el) => el.child(refineBtn))
      .child(this.startButton(task, t))
      .child(this.iconButton("copy-open", "link", t, null, (cx) => this.copyLink(task, cx), "Copy task link for an agent"))
      .child(this.deleteButton(task, t, "del-open"));
    const label = (s) => div().flex_none().text_size(11.5).font_medium().text_color(t.dim).child(s);
    // Priority: the same dropdown as on the card.
    const priority = h_flex().w_full().gap(8).items_center().flex_none()
      .child(label("Priority"))
      .child(this.priorityButton(task, t, "prio-open", true));
    // Projects to pick with one click: the board's and the spaces' names.
    const current = oneLine(this.projectInput.value());
    const known = new Set(this.projects());
    for (const s of spaces()) if (oneLine(s.name) && s.name !== "~") known.add(oneLine(s.name));
    const picks = [...known].filter((p) => p !== current).sort((a, b) => a.localeCompare(b)).slice(0, 12);
    // Progress: formatted, as the file says now; a text field only after "Edit".
    const progress = task.progress ?? "";
    const result = resultOf(progress);
    const count = checkCount(progress);
    const progressHead = h_flex().w_full().gap(8).items_center().flex_none()
      .child(label("Progress"))
      .when(count.total > 0, (el) => el.child(this.checkBadge(count, t, "count-open")))
      .child(div().flex_1())
      .child(this.progressEditing
        ? this.pillButton("progress-view", "check", "Done editing", t, (cx) => this.stopEditingProgress(cx))
        : this.pillButton("progress-edit", "edit", "Edit", t, (cx) => this.editProgress(task, cx)));
    const planView = Boolean(task.refine) && !this.descEditing;
    const progressBody = this.progressEditing
      ? Textarea.new(this.progressInput).w_full().flex_none().px(10).py(8).rounded(8).border_1()
        .border_color(this.progressFocused ? t.accent : t.input).bg(t.background).text_size(13).text_color(t.foreground)
      : v_flex().w_full().flex_none().px(12).py(10).rounded(8).border_1().border_color(t.border).bg(t.chrome).text_size(13)
        .child(progress.trim()
          ? this.markdown(`progress-${task.id}`, progress, task).selectable(true)
          : div().text_color(t.dim).child("Nothing yet. Agents write how the work goes here."));
    // The buttons stay on top; everything under them scrolls when it doesn't fit.
    const fields = v_flex().w_full().gap(8).pr(6).pb(4)
      // The agent's summary first: what was done and where the result is.
      .when(Boolean(result), (el) => el.child(this.resultBox(result, task, t, `result-open-${task.id}`)))
      // Its parts, in their order.
      .when(this.subtaskCount(task).total > 0, (el) => el.child(this.subtaskList(task, t)))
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
      // A plan reads as formatted text (headings, steps, checks), a field only after "Edit".
      .child(h_flex().w_full().gap(8).items_center().flex_none()
        .child(label(task.refine ? "Description · the plan" : "Description"))
        .child(div().flex_1())
        .when(Boolean(task.refine), (el) => el.child(this.descEditing
          ? this.pillButton("desc-view", "check", "Done editing", t, (cx) => this.stopEditingDescription(cx))
          : this.pillButton("desc-edit", "edit", "Edit", t, (cx) => this.editDescription(cx)))))
      // Grows with its text (see init), so a long description scrolls with the page.
      .child(planView
        ? v_flex().w_full().flex_none().px(12).py(10).rounded(8).border_1().border_color(t.border).bg(t.chrome).text_size(13)
          .child(task.description.trim()
            ? this.markdown(`desc-${task.id}`, task.description, task).selectable(true)
            : div().text_color(t.dim).child("No description yet."))
        : Textarea.new(this.descInput).w_full().flex_none().px(10).py(8).rounded(8).border_1()
          .border_color(this.descFocused ? t.accent : t.input).bg(t.background).text_size(13).text_color(t.foreground))
      // Where agents report: kept apart from the description, updated live while they work.
      .child(progressHead)
      .child(progressBody)
      .child(h_flex().w_full().gap(10).flex_none().items_center().text_size(11).text_color(t.dim)
        .child(div().flex_1().min_w(0).truncate().child(this.displayPath(task.id)))
        .child(div().flex_none().child("Saved when you leave a field · Esc to go back")));
    // Who works on it and how it goes, with the way to its terminal.
    const state = states.get(task.id) ?? null;
    const kind = this.kindOf(task, states);
    // Its plan: being made, waiting for the person, or approved (To do).
    const planMode = inPlanning(task);
    const planRow = (planMode || (task.column === "todo" && task.refine === "approved" && !task.agent && !task.queued)) &&
      this.planPanel(task, kind, state, t);
    const agentRow = !planMode && state && v_flex().w_full().gap(6).p(8).flex_none().rounded(8).border_1()
      .border_color(kind === "you" ? t.blocked + "66" : kind === "lost" ? lostColor(t) + "66" : t.border)
      .bg(kind === "you" ? t.blocked + "14" : kind === "lost" ? lostColor(t) + "14" : t.chrome)
      .child(h_flex().w_full().gap(8).items_center()
        .child(div().flex_1().min_w(0).child(this.agentLine(state, t, kind === "review" || kind === "lost" ? kind : null)))
        // A small next task for the same agent, in its session.
        .when(state.kind !== "gone", (el) => el.child(this.pillButton("more-open", "plus", "New task for it", t,
          () => this.openQuickTask(task, state.address))))
        .when(state.status !== "gone", (el) => el.child(kind === "you"
          ? this.agentButton(task, state, t, "go-open")
          : this.pillButton("go-open", "terminal", "Go to agent", t, (cx) => this.goToAgent(task, cx)))))
      .when(kind === "you", (el) => el.child(this.askBox(state, t)))
      .when(kind === "lost", (el) => el.child(this.lostBox(task, state, t, "lost-open")))
      // Tasks queued behind this one: they wait until it's marked finished.
      .when(task.column === "doing" && this.queueOf(task.agent).length > 0,
        (el) => el.child(this.holdLine(kind, this.queueOf(task.agent).length, t)));
    // Waiting in a running agent's queue.
    const queueRow = !state && task.column === "todo" && task.queued && h_flex().w_full().p(8).flex_none().rounded(8)
      .border_1().border_color(t.border).bg(t.chrome).child(this.queueLine(task, t, "unq-open"));
    // Who worked on it before (past_agents in its file).
    const history = task.pastAgents?.length > 0 && div().w_full().flex_none().px(2).text_size(11.5).text_color(t.dim)
      .child(`Worked on it before: ${task.pastAgents.join(", ")}${task.session ? ` · its conversation: ${task.session}` : ""}`);
    return v_flex().id("detail").w_full().flex_1().min_h(0).gap(8)
      .child(top)
      .when(narrow, (el) => el.child(status))
      .child(priority)
      .when(Boolean(task.parent), (el) => el.child(this.parentLine(task, t, "parent-open", true)))
      .when(Boolean(planRow), (el) => el.child(planRow))
      .when(Boolean(agentRow), (el) => el.child(agentRow))
      .when(Boolean(history), (el) => el.child(history))
      .when(Boolean(queueRow), (el) => el.child(queueRow))
      .child(v_flex().id("detail-scroll").w_full().flex_1().min_h(0).overflow_y_scrollbar().child(fields));
  }

  render() {
    const t = theme();
    this.drawCache = new Map();
    try { return this.draw(t); } finally { this.drawCache = null; }
  }

  draw(t) {
    if (props()?.startMenu) return this.startMenu(t);
    if (props()?.quickTask) return this.quickTaskView(t);
    if (props()?.priorityMenu) return this.priorityMenu(t);
    if (isNewTaskDialog(props())) return this.newTaskView(t);
    const zoom = Number(settings()?.zoom) || 1;
    const narrow = this.width > 0 && this.width / zoom < NARROW;
    const open = this.visible().filter((x) => x.column !== "done").length;
    const shown = this.open ? this.tasks.find((x) => x.id === this.open) : null;
    const newProject = this.filter != null ? this.filter : this.spaceProject();
    const states = this.agentStates();
    const waiting = this.ordered(states).filter((x) => this.kindOf(x, states) === "you");
    const lost = this.ordered(states).filter((x) => this.kindOf(x, states) === "lost");
    const checks = this.visible().filter((x) => ["review", "check"].includes(this.kindOf(x, states))).length;
    const plans = this.visible().filter((x) => this.kindOf(x, states) === "plan").length;

    const focusButton = h_flex().id("focus-mode").h(26).px(9).gap(5).flex_none().items_center().rounded(6)
      .border_1().border_color(this.focusMode ? t.blocked : t.border).when(this.focusMode, (el) => el.bg(t.blocked + "26"))
      .text_size(12).text_color(this.focusMode ? t.blocked : t.muted).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip("Only what needs you stands out · F, or Esc to leave")
      .on_click((_e, cx) => { cx.stop_propagation(); this.setFocusMode(!this.focusMode, cx); })
      .child(svg("mods/board/focus.svg").size(13))
      .child("Focus");
    // Review: only what waits for the person's check, from every project.
    const inReview = this.tasks.filter((x) => x.column === "review").length;
    const rc = reviewColor(t);
    const reviewButton = h_flex().id("review-mode").h(26).px(9).gap(5).flex_none().items_center().rounded(6)
      .border_1().border_color(this.reviewMode ? rc : t.border).when(this.reviewMode, (el) => el.bg(rc + "26"))
      .text_size(12).text_color(this.reviewMode ? rc : t.muted).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip("Show everything in Review, from every project · R, or Esc to leave")
      .on_click((_e, cx) => { cx.stop_propagation(); this.setReviewMode(!this.reviewMode, cx); })
      .child(svg("mods/board/check.svg").size(13))
      .child("Review")
      .child(div().text_color(this.reviewMode ? rc : t.dim).child(String(inReview)));
    const header = h_flex().w_full().gap(10).items_center().flex_none()
      .child(div().text_size(16).font_semibold().child("Task board"))
      .child(div().text_size(12).text_color(t.dim).child(this.loaded ? `${open} open` : "loading…"))
      .when(waiting.length > 0, (el) => el.child(div().text_size(12).font_medium().text_color(t.blocked).child(`${waiting.length} need${waiting.length === 1 ? "s" : ""} you`)))
      .when(lost.length > 0, (el) => el.child(div().text_size(12).font_medium().text_color(lostColor(t)).child(`${lost.length} without agent`)))
      .when(checks > 0, (el) => el.child(div().text_size(12).font_medium().text_color(reviewColor(t)).child(`${checks} to review`)))
      .when(plans > 0, (el) => el.child(div().text_size(12).font_medium().text_color(reviewColor(t)).child(`${plans} plan${plans === 1 ? "" : "s"} to approve`)))
      .child(div().flex_1())
      .when(!shown && !narrow, (el) => el.child(div().min_w(0).truncate().text_size(11).text_color(t.dim)
        .child("j/k move · Enter go to agent · O open · X pick · P priority · F focus · R review · drag a card to move it")))
      .when(!shown, (el) => el.child(reviewButton))
      .when(!shown, (el) => el.child(focusButton));

    // NEXT MOVE: the task that has waited for the person the longest.
    const next = waiting[0];
    const nextState = next ? states.get(next.id) : null;
    // A plan with questions (its agent ended its turn): they're in the plan, answered from the opened task.
    const nextQs = next && inPlanning(next) && nextState?.kind !== "you" ? derived(next).questions : [];
    const nextMove = next && v_flex().w_full().flex_none().gap(6).px(12).py(10).rounded(8)
      .bg(t.blocked + "14").border_1().border_color(t.blocked + "66")
      .child(h_flex().w_full().gap(8).items_center()
        .child(div().flex_none().text_size(10.5).font_semibold().text_color(t.blocked).child("NEXT MOVE"))
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim)
          .child([next.project, nextState?.since ? `waiting ${dur(Date.now() - nextState.since)}` : null,
            waiting.length > 1 ? `${waiting.length - 1} more after it` : null].filter(Boolean).join(" · "))))
      .child(div().w_full().whitespace_normal().text_size(14).font_medium().text_color(t.foreground)
        .child(nextQs.length ? `${next.title}: the plan asks “${nextQs[0]}”${nextQs.length > 1 ? ` (and ${nextQs.length - 1} more)` : ""}`
          : this.asks[nextState.address] ? `${next.title} asks: “${this.asks[nextState.address]}”` : `${next.title}: the agent waits for you`))
      .child(h_flex().w_full().gap(6).items_center()
        .child((nextQs.length ? this.solidButton("next-answer", "reply", "Answer", t.blocked, t, (cx) => { this.sel = next.id; this.openDetail(next, cx); })
          : this.agentButton(next, nextState, t, "next-answer")) ?? div())
        .child(this.pillButton("next-open", "chevron-right", "Open task", t, (cx) => { this.sel = next.id; this.openDetail(next, cx); })));

    // No agent waits: the next move is a task nobody works on any more.
    const gone = !next && lost[0];
    const goneState = gone ? states.get(gone.id) : null;
    const lostMove = gone && v_flex().w_full().flex_none().gap(6).px(12).py(10).rounded(8)
      .bg(lostColor(t) + "14").border_1().border_color(lostColor(t) + "66")
      .child(h_flex().w_full().gap(8).items_center()
        .child(div().flex_none().text_size(10.5).font_semibold().text_color(lostColor(t)).child("NEXT MOVE"))
        .child(div().flex_1().min_w(0).truncate().text_size(11.5).text_color(t.dim)
          .child([gone.project, goneState?.status === "exited" ? `its agent quit (${goneState.address})` : `its terminal closed (${goneState?.address})`,
            lost.length > 1 ? `${lost.length - 1} more like it` : null].filter(Boolean).join(" · "))))
      .child(div().w_full().whitespace_normal().text_size(14).font_medium().text_color(t.foreground)
        .child(`${gone.title}: nobody works on it now`))
      .child(h_flex().w_full().gap(6).items_center()
        .child(this.continueButton(gone, t, "next-cont"))
        .child(this.pillButton("next-todo", "chevron-left", "Back to To do", t, (cx) => this.setColumn(gone, "todo", cx)))
        .child(this.pillButton("next-open-lost", "chevron-right", "Open task", t, (cx) => { this.sel = gone.id; this.openDetail(gone, cx); })));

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

    // A press on the columns gives the board the keyboard (j/k, Enter, F); the fields keep theirs.
    const takeKeys = (_e, _cx) => { if (!this.handle.is_focused()) this.handle.focus(); };
    const body = shown
      ? this.detail(shown, t, narrow, states)
      : narrow
        ? v_flex().id("board-scroll").w_full().flex_1().min_h(0).overflow_y_scrollbar().on_mouse_down("left", takeKeys)
            .child(v_flex().w_full().gap(12).children(this.shownColumns().map((c) => this.column(c, t, narrow, states))))
        : div().id("board-columns").flex().flex_row().w_full().gap(12).flex_1().min_h(0).on_mouse_down("left", takeKeys)
            .children(this.shownColumns().map((c) => this.column(c, t, narrow, states)));

    return v_flex().id("board-root").track_focus(this.handle).on_key_down((e, cx) => this.key(e, cx))
      .on_window_mouse_move((e, cx) => this.dragMove(e, cx))
      .on_window_mouse_up("left", (_e, cx) => this.endDrag(cx))
      .when(Boolean(this.drag?.moved), (el) => el.cursor_grabbing())
      .on_size_change((size, cx) => {
        if (Math.abs((size?.width ?? 0) - this.width) > 1) { this.width = size.width; cx.notify(); }
      })
      .size_full().p(14).gap(12).bg(t.background).text_color(t.foreground)
      .child(header)
      .when(!shown && Boolean(nextMove), (el) => el.child(nextMove))
      .when(!shown && Boolean(lostMove), (el) => el.child(lostMove))
      .when(!shown && this.reviewMode, (el) => el.child(this.reviewBar(t, inReview)))
      .when(!shown && !this.reviewMode, (el) => el.child(this.filterRow(t, states)))
      .when(!shown && !this.reviewMode && Boolean(this.newProject), (el) => el.child(this.newProjectRow(t)))
      .when(!shown && !this.reviewMode && !this.newProject && Boolean(this.filter), (el) => el.child(this.projectInfo(t)))
      .when(!shown && !this.reviewMode, (el) => el.child(addRow))
      .when(Boolean(this.broken), (el) => el.child(banner(this.broken, t.blocked)))
      .when(Boolean(this.registryBroken) && !this.broken, (el) => el.child(banner(this.registryBroken, t.blocked)))
      .when(Boolean(this.notice) && !this.broken, (el) => el.child(banner(this.notice, t.muted)))
      .child(body)
      // Tasks ticked for a run: what will go, and the button that starts it.
      .when(!shown && this.pickedTasks().length > 0, (el) => el.child(this.runBar(this.pickedTasks(), t)));
  }
}
