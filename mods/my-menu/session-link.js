// "Copy session link": one line that points another agent (in any space) at a session.
// "Herdr session t8j: <file>": the terminal and, for Claude Code and Codex, the file with its whole
// conversation, which stays after it ends; for OpenCode the command that prints it (it keeps all
// sessions in one database). With neither: the program, its name and folder.
//
// An identical copy lives in mods/my-pane/session-link.js (a mod can't import from another
// mod's folder): change both together.

import { terminals, panes, home, readTextFile, hc, exec } from "herdr";
import * as fs from "fs/promises";

const onWindows = () => /^[A-Za-z]:/.test(home());
const shown = (p) => (onWindows() ? String(p).replace(/\//g, "\\") : String(p));
const leaf = (entry) => String(entry).split(/[\\/]/).pop();
const sameFolder = (a, b) => Boolean(a && b) && shown(a).replace(/[\\/]+$/, "").toLowerCase() === shown(b).replace(/[\\/]+$/, "").toLowerCase();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function readJson(path) {
  try { return JSON.parse((await readTextFile(path)) ?? "null"); } catch { return null; }
}

// A file's first line (readTextFile stops at 1 MiB; a long conversation is bigger).
async function firstLine(path) {
  let text = null;
  try { text = await readTextFile(path); } catch {}
  if (text == null) try { text = await fs.readFile(path, "utf8"); } catch {}
  return text == null ? null : String(text).split("\n", 1)[0];
}

// The terminal as `hc get` shows it: terminals() has no foreground process (its pid is the key
// to Claude Code's own session file).
async function details(address) {
  try {
    const r = await hc(["get", address, "--json"]);
    const text = typeof r === "string" ? r : r?.stdout ?? "";
    return JSON.parse(text);
  } catch { return null; }
}

// A program's flag value in an argv: `--session-id X`, `--resume X`, `--session-id=X`.
function flag(argv, names) {
  const list = (argv ?? []).map(String);
  for (let i = 0; i < list.length; i++) {
    for (const n of names) {
      if (list[i] === n && UUID.test(list[i + 1] ?? "")) return list[i + 1];
      if (list[i].startsWith(`${n}=`) && UUID.test(list[i].slice(n.length + 1))) return list[i].slice(n.length + 1);
    }
  }
  return null;
}

// Claude Code: `~/.claude/sessions/<pid>.json` holds the conversation it has open now (it follows
// /clear and /resume); the command line's --session-id / --resume is the fallback.
async function claudeConversation(info) {
  const fg = info?.foreground;
  const own = fg?.pid ? await readJson(`${home()}/.claude/sessions/${fg.pid}.json`) : null;
  const id = (UUID.test(own?.sessionId ?? "") && own.sessionId) || flag(fg?.argv, ["--session-id", "--resume", "-r"]) || flag(info?.argv?.flatMap((a) => String(a).split(/\s+/).map((w) => w.replace(/^'|'$/g, ""))), ["--session-id", "--resume", "-r"]);
  if (!id) return null;
  const root = `${home()}/.claude/projects`;
  // Its folder is named after where it started (letters and digits kept, the rest "-").
  const start = own?.cwd ?? fg?.cwd ?? info?.cwd;
  const guess = start ? `${root}/${String(start).replace(/[^A-Za-z0-9]/g, "-")}/${id}.jsonl` : null;
  if (guess && (await fs.exists(guess).catch(() => false))) return { id, file: guess, name: own?.name ?? null };
  try {
    for (const entry of await fs.readdir(root)) {
      const file = `${root}/${leaf(entry)}/${id}.jsonl`;
      if (await fs.exists(file).catch(() => false)) return { id, file, name: own?.name ?? null };
    }
  } catch {}
  return { id, file: null, name: own?.name ?? null };
}

// Codex keeps no file per process. Its conversations (`~/.codex/sessions/YYYY/MM/DD/rollout-…-<id>.jsonl`,
// ids that start with their time) are matched by folder and time: the newest one begun in this
// terminal's folder since the terminal started. Only when no other live Codex works in that
// folder: a wrong conversation would be worse than none.
async function codexConversation(info, all) {
  const resumed = flag(info?.foreground?.argv, ["resume"]);
  const cwd = info?.foreground?.cwd ?? info?.cwd;
  const others = all.filter((t) => t.address !== info.address && t.state === "live" && (t.program?.key === "codex" || t.report?.app === "codex") && sameFolder(t.cwd, cwd));
  if (!resumed && others.length) return null;
  const since = Number(info?.created_ms) || 0;
  const root = `${home()}/.codex/sessions`;
  const found = [];
  const day = 86400000;
  for (let at = since - day; at <= Date.now() + day; at += day) {
    const d = new Date(at);
    const dir = `${root}/${d.getFullYear()}/${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}`;
    let names = [];
    try { names = (await fs.readdir(dir)).map(leaf); } catch { continue; }
    for (const name of names) {
      const m = /-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/i.exec(name);
      if (!m) continue;
      if (resumed) { if (m[1].toLowerCase() === resumed.toLowerCase()) found.push({ id: m[1], file: `${dir}/${name}`, time: 0 }); continue; }
      // UUID v7: the first 48 bits are the time it began, in ms.
      const time = parseInt(m[1].replace(/-/g, "").slice(0, 12), 16);
      if (time >= since - 5000) found.push({ id: m[1], file: `${dir}/${name}`, time });
    }
  }
  found.sort((a, b) => b.time - a.time);
  for (const c of found) {
    let first = null;
    try { first = JSON.parse((await firstLine(c.file)) ?? ""); } catch { continue; }
    const meta = first?.type === "session_meta" ? first.payload : null;
    if (!meta) continue;
    if (resumed || (meta.originator === "codex-tui" && sameFolder(meta.cwd, cwd))) return { id: c.id, file: c.file, name: null };
  }
  return null;
}

// OpenCode doesn't say which session a terminal shows, only its title ("OC | <title>", cut to 37
// characters and an ellipsis past 40). It is matched by title and folder; when several fit, only the
// one named on the command line counts: a wrong conversation would be worse than none.
async function opencodeSession(info, title) {
  const m = /^OC \| (.+)$/.exec(String(title ?? "").trim());
  const fg = info?.foreground;
  const cwd = fg?.cwd ?? info?.cwd;
  if (!m || !cwd) return null;
  const want = m[1];
  const program = /opencode(\.exe)?$/i.test(fg?.argv?.[0] ?? "") ? fg.argv[0] : "opencode";
  let list = [];
  try {
    const r = await exec(program, ["session", "list", "--format", "json", "-n", "1000"], { cwd, timeout: 5000 });
    list = JSON.parse(r.stdout);
  } catch { return null; }
  const fits = list.filter((s) => {
    const t = String(s.title ?? "");
    return /^ses_\w+$/.test(s.id) && sameFolder(s.directory, cwd) && (t.length > 40 ? `${t.slice(0, 37)}\u2026` : t).trim() === want;
  });
  if (fits.length === 1) return fits[0].id;
  return fits.find((s) => (fg?.argv ?? []).some((a) => String(a) === s.id || String(a) === `--session=${s.id}`))?.id ?? null;
}

// What the session is called: the pane's name, the agent's own session name, its title.
function nameOf(term, pane, conv) {
  const strip = (s) => String(s ?? "").replace(/^[^\p{L}\p{N}"'(\[]+/u, "").trim();
  const title = strip(term?.title);
  const prog = term?.program?.name;
  return pane?.name || conv?.name || (title && title !== term?.address && title !== prog && !/^[A-Za-z]:\\|^[~/]/.test(title) ? title : null);
}

// The line to copy for terminal `address`. Never fails: without details it still names the terminal.
export async function sessionLink(address) {
  const all = terminals();
  const term = all.find((t) => t.address === address);
  const pane = panes().find((p) => p.terminal === address);
  const remote = address.includes("/");
  const info = remote ? null : await details(address);
  const key = term?.program?.key ?? null;
  const app = term?.report?.app ?? info?.status?.app ?? null;
  let conv = null;
  if (info && (key === "claude" || app === "claude-code" || /^claude(\.exe)?$/i.test(info.foreground?.name ?? ""))) conv = await claudeConversation(info);
  else if (info && (key === "codex" || app === "codex" || /^codex(\.exe)?$/i.test(info.foreground?.name ?? ""))) conv = await codexConversation({ ...info, address }, all);

  // The conversation file says it all; how to use the line is in the agents' global instructions.
  if (conv?.file) return `Herdr session ${address}: ${shown(conv.file)}`;

  if (info && (key === "opencode" || app === "opencode")) {
    const id = await opencodeSession(info, term?.title || info.title);
    if (id) return `Herdr session ${address}: opencode session export ${id}`;
  }

  // Neither (a shell, another agent, another machine): what the terminal is and where.
  const program = term?.program?.name ?? "terminal";
  const name = nameOf(term, pane, conv);
  const folder = pane?.cwd ?? term?.cwd ?? info?.cwd ?? null;
  return `Herdr session ${address}: ${program}${name ? ` "${name.replace(/"/g, "'")}"` : ""}${folder ? ` (${shown(folder)})` : ""}${conv?.id ? `, session id ${conv.id}` : ""}`;
}
