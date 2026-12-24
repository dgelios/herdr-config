# Notes on this setup

## Task board (`mods/board`)

- A personal mod (not shipped by Herdr): a kanban board with three columns —
  "To do" (`todo`), "In progress" (`doing`), "Done" (`done`). UI is in English
  (the person asked for that; chat with them stays in Ukrainian).
- Opened from the command palette (Ctrl+Shift+P → "Task board", Ukrainian "дошка"
  also matches): in a new tab, or beside the current pane. No key binding (keys.json left untouched on purpose).
- Since 2026-12-02 each task is its own Markdown file, `~/.config/herdr-app/board/tasks/<id>.md`:
  a `---` header with `title:`, `project:`, `column: todo|doing|done`, `created: <ms>` (unknown
  header lines are kept), then a fixed `<!-- Herdr task board. Agent: ... -->` note (the board
  rewrites it; it tells agents to set `column: doing` when they start), then the description.
  The old `board/tasks.json` was migrated once and kept as `board/tasks.json.migrated`.
- File names (since 2026-12-02): `<project>--<title>--<id>.md`, slugs in Latin (Cyrillic
  transliterated), project ≤24 and title ≤40 chars. The id after the last `--` is the task's
  identity and never changes. The board renames a file when the person changes its title or
  project, but only while the task is in To do (an agent working on it keeps a valid path).
  Plain `<id>.md` files are renamed once when the board starts. Rollback copy of the code
  before this change: `board/code-backup/main.before-names.js`.
- Click a card → edit Title, Project and Description in place (the buttons row stays fixed, the
  fields below scroll; the description grows with its text via `set_auto_grow`; saved when a field loses focus,
  Esc / "Board" goes back; only the fields the person changed are written, onto the file as it is
  now, so an agent's edits meanwhile survive; untouched fields pick up outside changes live).
- Link icon (card and detail) copies `Herdr task: <path to the .md>` for pasting to an agent.
- One board for all projects: `project:` label per task, filter chips on top (All / each project /
  No project; remembered in the mod's localStorage). New tasks get the chosen project, or with
  "All" the shown space's name ("~" counts as none). Clear in Done clears only what the filter shows.
- Delete (×) and Clear ask with a second click within 3 seconds.
- "Start with…" (opened task, top row): a popup (the board mod itself with props `{startMenu}`)
  lists installed agents (knownAgents, cached in shared `new-menu.agents`). Picking one: finds the
  task file by id, sets `column: doing`, then `tab.new {space, folder: space.folder, name: title,
  argv: agent.run, task: "Herdr task: <path> - read this file and do the task it describes."}`.
  The space is the open one named like the task's project (case-insensitive, the shown one first).
  No project or no such open space → the button is disabled with a tooltip (the person asked for
  that until they decide what should happen then).
- The person is not a programmer; explain changes in plain Ukrainian.

## Keys (`keys.json` is now the person's own — Herdr no longer refreshes it on upgrade)

- `ctrl-shift-n` → `space.new` with `folder: F:\Corsair_sources` (asked for on 2026-12-02).
  Only this key was changed; the sidebar "+" buttons and the palette's "New space" still use
  Herdr's default folder (they chose not to clone the layout and mods for that).
- `terminal` section: `ctrl-c` → `terminal.copy` (asked for on 2026-12-02): copies when text is
  selected, otherwise Ctrl+C still goes to the program as usual.
- New default shortcuts from future Herdr releases must be added to `keys.json` by hand.
- `terminal` section: `ctrl-backspace`, `ctrl-left`, `ctrl-right` → `"terminal"` (2026-12-02), instead of
  Herdr's `send:\u0017` / `send:\u001bb` / `send:\u001bf`. Reason: with a Ukrainian/Russian layout the
  `send:` text reaches the program as that layout's letter (Ctrl+Backspace typed "ц" — the W key).
  The real keys are layout-proof and were tested (via `hc keys`) to delete a word / jump a word in
  Claude Code, Codex and PowerShell (PSReadLine binds Ctrl+Backspace to BackwardKillWord).
  Possible downside: over ssh into bash, Ctrl+Backspace may delete one character only.
- `terminal` section: `alt-backspace` → `my-agents.clear-line` (2026-12-02): clears the whole input line
  in any layout. my-agents' command loop runs `hc keys <focused terminal> end ctrl+u ctrl+end ctrl+home`:
  herdr-core sends keys by name (layout-proof, checked with a Ukrainian layout active), End+Ctrl+U clears
  Claude Code / readline, Ctrl+End+Ctrl+Home clears PowerShell, and each ignores the other's keys.
  Codex has no clear-line key (nothing happens there). Needs the Agents list shown (mod commands reach
  shown copies only).

## Close button in the Agents list (`mods/my-agents`, layout `my-main`) — 2026-12-02

- The person wanted to close agents from the sidebar. Shipped `agents` mod was cloned to
  `mods/my-agents` and `main` layout to `layouts/my-main.json` (its `agents` block points to
  `my-agents`); `my-main` is the shown layout now.
- Hovering an agent row (or a sub-agent row) shows an × next to the pin. Click → the shipped
  `confirm` dialog ("Close agent?") → `terminal.kill {terminal}`. That closes the pane, and a tab
  or space left empty closes too (no second question — `pane.close` would instead fail on the last
  pane of a space without `confirmed`).
- Clones don't get Herdr's updates to `agents` / `main`; re-clone and re-apply if those change.
  Ctrl+Shift+L switches back to the original `main`.

## Spaces list hidden; Agents list shows spaces (2026-12-02)

- In `layouts/my-main.json` the `spaces` block has `"hidden": true` (the person didn't want the Spaces panel).
- `mods/my-agents` now defaults to "Grouped by space" (SORTS order swapped) and in that mode lists
  **every** space as a header (spaces' own order, even with "no agents"): click = `space.select`,
  right-click = the shipped space menu (`menu` mod, `{tab:"space", target:{id}}`: rename, close, ...),
  the chevron folds. The active space is bold with an accent folder icon. A `+` in the Agents
  header runs `space.new` (the hidden Spaces list's + button). Priority mode is unchanged.
- "New here" (2026-12-02): hovering a space header or an agent row shows a `>_` button. Click → a
  popup (my-agents itself with props `{newMenu: {space, folder, machine}}`): "Terminal" first, then
  the installed agents (knownAgents, cached in shared `new-menu.agents` like the shipped + menu).
  It runs `tab.new {space, folder, argv?}`: a space header uses the space's `folder`, an agent row
  its pane's live `cwd`. A "New tab | Side by side" switch on top (shared `my-agents.newPlace`):
  side by side = `pane.focus` the agent's pane (space header: its shown tab's focused/last terminal),
  then `terminal.open {folder, argv?, place:"right"}`.
- Side by side / back to tabs (2026-12-02): a hovered space header also shows a columns button when
  its terminals are in several tabs → moves them all into its shown tab (each `terminal.park` then
  `terminal.keep {place: right|down}` beside the biggest tile: 2 = row, 3 = one + two stacked, 4 = grid).
  When they already share one tab, the button (two squares) gives each its own tab again
  (`terminal.keep {place:"tab"}`). Mod commands apply a moment later and park is async in core, so
  each step waits for `panes()` to show it (`waitFor`, cx.sleep polling); firing park+keep in one tick
  leaves the terminal parked without a pane. Mod panes (Task board) are never moved.
- Side by side takes **only the space's running agents** (fixed 2026-12-04, the person asked): `agentPanes(sp)` in
  `mods/my-agents/main.js` = `agents()` of that space minus shells whose agent quit (`quitAddresses`, a copy of the
  board's). Plain shells and leftover `pwsh -NoExit` shells stay in their tabs. Before, it pulled every terminal of the
  space, so six old empty PowerShells piled into one tab. Target: the shown tab if an agent is there, else the first tab
  with one. The button shows only when the space's agents are in 2+ tabs. Tested with fake agents (node + OSC 7501).

## "Open beside" / "Back to separate tabs" everywhere (2026-12-02)

- Clones now in use by `layouts/my-main.json`: `my-menu` (of `menu`; also the root's
  `"terminal_menu": "my-menu"`), `my-tabs` (of `tabs`; its tab right-click opens `my-menu`),
  `my-pane` (of `pane`; the pane header). Space headers in my-agents open `my-menu` too.
- Context menus (`my-menu`):
  - tab right-click: "Open beside" (a tab other than the shown one: its terminals come into the
    shown tab) and "Back to separate tabs" (any tab with 2+ terminals, the active one too: all but
    the first get their own tab);
  - terminal right-click: "Move to its own tab" when it shares its tab;
  - agent row right-click in the Agents list (new, `{tab:"agent", target:{terminal, name}}`):
    Open beside / Move to its own tab / Pin / Close agent… (confirm dialog, `terminal.kill`).
  "Open beside" is offered only for terminals on the shown space's machine.
- Pane header (`my-pane`): every button has a tooltip; a pane sharing its tab with other terminals
  shows a two-squares "Back to its own tab (keeps running)" button on hover.
- How moves run: shared code in `mods/my-menu/arrange.js`, with an identical copy in
  `mods/my-agents/arrange.js` (a mod can't import from another mod's folder — keep both the same).
  The menu / header puts `{kind: "beside" | "own-tab", terminals}` in shared `my-agents.job`, closes,
  and sends `my-agents.job`; the Agents list (`my-agents`, `runJob`) does the park → keep steps.
  Reason: a popup is cancelled when it closes and a header dies with its pane, mid-move. With the
  sidebar hidden, the menu does the move itself and closes when done; the header shows a toast.
- Tab names on the way back (fixed 2026-12-02): `terminal.keep {place:"tab"}` names the new tab
  after the terminal's address ("t2g"). `moveTerminal` now remembers a named tab's name when its
  only terminal moves beside another one (shared `arrange.tab-names`, by terminal) and puts it
  back when that terminal gets its own tab again; with nothing remembered, an address-named tab
  goes back to Herdr's own name (`tab.rename {name: ""}` → its number).
- These clones don't get Herdr's updates to `menu` / `tabs` / `pane`.

## Board button in the tab bar (2026-12-02)

- `layouts/my-main.json`: the right side panel's stack `panel-body` has a third child
  `{ "id": "board", "content": { "mod": "board" } }` next to `files` / `changes`.
- `mods/my-tabs`: a "Board" button (icon `mods/board/kanban.svg`) after Files / Changes toggles that
  panel like they do (remembered per space); `"board"` is always added to the `enabled` list.
- Middle click on a tab (press + release on the same tab) runs `tab.close {id}` (2026-12-02);
  Herdr asks first for a space's last tab.

## Board projects with folders (2026-12-02)

- `+ Project` chip (end of the board's filter row) → system folder picker → confirm the name
  (default: the folder's name) → saved in `board/projects.json`
  `{ "projects": [ { "name": "...", "folder": "C:\..." } ] }` (same name, any case → folder replaced).
  Projects there show as filter chips even without tasks. Filter on a project → a row with its folder,
  "Change folder"/"Set folder" (adds a label-only project to the file) and "Remove" (two clicks; tasks keep the label).
- "Start with…" now: open space named like the project → new tab there; else a local space whose
  `folder` is the saved folder → new tab there; else `space.new {name: project, folder, tab: title,
  argv, task, machine: ""}` (the person chose that). Disabled only without a project or a known folder.
- A broken projects.json shows a red banner and is never overwritten.
- In an opened task, the Project picks row ends with "+ New project": folder picker → the same
  confirm row under it (`newProject.forTask`) → saved to projects.json and set as this task's project.
- "Start with…" and agents' first message (fixed 2026-12-02): Herdr's `task` is passed as a plain
  command-line argument. That works for `claude` and `codex` (TASK_AS_ARGUMENT); OpenCode took it as a
  folder ("No directory or command named …") and its `--prompt` only pre-fills the input. Every other
  agent is now launched plain; the popup stays open ("Starting X…"), waits for the new pane's terminal
  to report `idle` (up to 60 s), then `hc send <t> "<message>"`; on failure a toast shows the message
  to paste. Tested by hand with OpenCode (tab.new + hc send → it answered).

## Model choice in "Start with…"; Copilot hidden (2026-12-02)

(The second popup described here was replaced the same day by one window: see "Start window: who, model, effort in
one place" at the end. The model lists and the ways a model is passed still hold.)

- Board "Start with…": picking Claude Code / Codex / OpenCode / Antigravity opens a second popup
  (board mod, props `startMenu.agent`): search field, "Default" (as the agent is set up), "last used"
  (shared `board.last-model`), then models grouped by provider. Lists (cached in shared
  `board.model-lists`, refreshed on open): Claude aliases fable/opus/sonnet/haiku (static);
  Codex from `~/.codex/models_cache.json` (visibility ≠ hide); Antigravity `agy models`;
  OpenCode `opencode models` ("provider/model", 393 lines, grouped by provider). Shell via `pwsh`
  (npm's opencode is a .cmd). Parsing tested in Node against the real outputs.
- How the model is passed: `claude --model X`, `codex --no-daemon -m X`, `agy --model X`.
  OpenCode's TUI has no --model (tested: "Unrecognized flag"); inline config only works on a
  private server: `pwsh -Command "$env:OPENCODE_CONFIG_CONTENT='{"model":"X"}'; opencode --standalone"`
  (tested in a Herdr tab: status reported, model shown). Without --standalone the shared
  background server ignores it.
- Copilot (`copilot`) is left out of: the board's Start with…, my-agents' "New here", and the tab
  bar's + menu — which is now a clone `mods/my-new-menu` (my-tabs opens it instead of `new-menu`).

## Progress kept apart from the description (2026-12-02)

- Task files end with a `## Progress` section (after the description); the agent note now tells agents
  to append progress/findings/results there and leave the description alone. Parsing: the FIRST heading
  `## Progress` or `## Прогрес` (more words allowed, e.g. "## Прогрес (Claude Code, 2026-12-02)" —
  such a heading is kept as the first line of the progress) starts it; bare duplicates are dropped.
- Opened task: a "Progress" text field under Description (live-updated while untouched, like the
  others). Cards show the last progress line ("↳ …", working color).
- On start the board rewrites every task file to the current layout (note + Progress section) if it
  differs; unchanged files aren't written.

## Board knows each task's agent (ideas from jkuepker/herdr-layouts "board", 2026-12-02)

That layout wasn't installed (it only fronts the `xo` CLI, not on this machine; its mod name `board`
clashes with ours). Its ideas were built into our `mods/board` instead:
- Task header line `agent: <terminal address>`. Written by Start with… (the new pane's terminal), by
  agents themselves (the note and CLAUDE.md / Codex AGENTS.md ask for `$HC_TERMINAL_ID`), or found by the
  board: a task in progress without one gets the only agent whose screen/history (`hc read --lines 4000`)
  has the hand-off line `Herdr task: …--<id>.md` at a line start (prompt marks only; tool output doesn't
  count; two candidates = no guess). Re-checked when the set of live agents changes, at most every 15 s.
- Card states (open tasks only), from `agents()` + the tab's `changed_at` / `working_since`:
  blocked = "needs you" (theme `blocked` color: left bar, tinted card, "ASKS YOU" box with the lowest
  line ending in "?" from `hc read --lines 60`, refreshed every 6 s, Answer button); done/idle while
  In progress = "check it" (`done` color, solid Done button); working = spinner + time; agent gone/exited.
  In progress sorts: needs you (longest wait first), check, working, rest.
- NEXT MOVE banner (longest-waiting task + its question, Answer / Open task); header counts
  "N needs you · N to check"; project chips get a color (theme ansi, hashed) and a yellow dot where
  someone waits; project badges on cards use the same color.
- Answer / Go to agent: `pane.focus {pane}` (a sub-agent without a pane: `terminal.peek`). Before
  switching space it sets shared `board.follow {space, until}`; `my-tabs` syncPanel then opens the
  board in that space instead of the space's remembered panel.
- Focus (button, key F, `board.focus`): everything but "needs you" fades to 25 %. Keys while the board
  has the keyboard (press on the columns gives it): j/k or arrows select, Enter goes to the agent (or
  opens the task), O opens, Esc leaves Focus. Commands `board.answer|focus|next|prev` (palette has
  "answer the agent that waits longest" and Focus) reach shown copies only.
- Tab bar (`my-tabs`): the Board button shows a count of blocked agents linked to board tasks (shared
  `board.links {address: {id, title}}`, published by the board on every reload, persisted in
  shared.json), or a green dot when one finished unseen.
- Done: per-card Archive and "Archive all" (two clicks) move files to `board/archive/` instead of
  deleting; moving a file back into `board/tasks/` restores it. Delete (×) still deletes.
- Tested live with fake agents (pwsh printing OSC 7501 `state=blocked|working|done`): all states,
  question, banner, counter, `board.answer` (jumped to the other space, board stayed open), Focus,
  auto-link. Backup of the code before this: `board/code-backup/main.before-agents.js`,
  `my-tabs.before-agents.js`.

## Review column (2026-12-02)

- Columns: To do / In progress / Review / Done (`column: review`; aliases "in review", "ready", "check").
  Review's color is the theme's `ansi5` (magenta), apart from Done's blue. NARROW raised to 760.
- The agent note, CLAUDE.md and Codex AGENTS.md: when finished set `column: review`; `done` only after the
  person reviewed and accepted it (or says so). Done is never set by the board itself.
- The board moves cards by itself (`autoMove`, every 2 s, also while the window is hidden): In progress ->
  Review when the linked agent ends its turn (Herdr `done`, or `idle` after the board saw it `working`);
  Review -> In progress when that agent works again and has no other open task (person asked for fixes).
  Writes only if the file still has the column the board saw. Tested live with a fake agent
  (working/done cycles: moved within ~2 s both ways).
- Cards: In progress has "Review" (solid when the agent stopped), Review has a solid "Done"; header
  "N to review"; the tab bar's Board button shows a magenta Review count (shared `board.review`) beside
  the yellow "needs you" count.

## Reading results: formatted Progress, "### Result", checkbox count (2026-12-02)

- Opened task: Progress shows as formatted Markdown (`TextView.markdown`, `raw_html(false)` so `<id>` in prose
  stays text; selectable). It becomes a text field only after the "Edit" button ("Done editing" saves and goes
  back). Saving the progress keeps what an agent appended meanwhile (the person's text, then the agent's new tail).
- Agents are asked (task-file note, `~/.claude/CLAUDE.md`, `~/.codex/AGENTS.md`) to write steps as `- [ ]`/`- [x]`
  and to end Progress with `### Result`: 1–3 lines + a link (URL, or a file as `[name](<C:/path/file>)`).
  The LAST `##`–`####` heading "Result"/"Results"/"Результат"/"Підсумок" counts; the block ends at the next
  heading of its level or above.
- Cards: Review (and Done, muted) show that block (first 4 lines) instead of the description / last progress
  line; the opened task shows it on top. A "✓ 5/7" badge counts Progress checkboxes (fenced code skipped).
- Links: http(s) open in the browser (`cx.open_url`); file links to documents (`DOC_EXT`: md, txt, json, pdf,
  images, office files…) and folders open with their app (pwsh `Invoke-Item`, path passed as a quoted literal);
  any other file (scripts, programs) is only shown selected in Explorer — a click must never run it.
  Relative paths use the project's folder. A link click on a card doesn't
  also open the card (`linkAt` guard).
- Board props `{ open: "<task id>" }` open that task directly (used to check the opened view in a window).
- Backup of the code before this: `board/code-backup/main.before-result.js`.

## Tasks for an agent that already runs: the same session (2026-12-02)

- "Start with…" (opened task, and a ▷ icon on To do cards) now lists **running agents** first (the task's space,
  then its project's space, free ones first; named by pane name → terminal title, as the Agents list shows them),
  then a new session as before. It is enabled when any agent runs, even without a project folder.
  - Free agent (`idle`/`done`): the file gets `column: doing`, `agent: <t>`, `started: <ms>`, then `hc send` types
    `Herdr task: <path> - read this file…` into its session.
  - Busy agent (`working`/`blocked`): the task stays in To do with `queued: <t>` + `queued_at: <ms>`; the card shows
    "queued for <agent> · #2 in line · after its turn" with × to take it out.
- The queue is sent by the board (`dispatchQueue`, in `tick`, also while the window is hidden): when the agent has
  been free for 3 s and has no board task in In progress, the oldest queued task is claimed (written only if the
  file still says `queued` for it, so two open boards never double-send) and sent. If `hc send` fails, it goes back
  into the queue with a toast. `hc send` refuses blocked agents anyway. Works only while some board copy is alive.
- "+" on a card with a live agent (In progress / Review), or "New task for it" in an opened task: a popup (board
  mod, props `{quickTask: {address, project}}`) — one line, Enter: creates the task in that project and hands it
  over (now or queued). A line over 80 chars: shortened title, whole text as description.
- `started:` fixes a race: an agent that was `done` (unseen) would otherwise look "stopped" right after the
  hand-over and autoMove would push the task to Review at once. While its tab hasn't changed state since `started`
  (≤2 min) the card counts as working ("pending"). A task in Review whose agent works on another board task shows
  "review", not "working".
- Tested live with a fake agent (pwsh printing OSC 7501 states, ReadLine): two queued tasks went one at a time,
  each once, each to Review after its turn; the first stayed in Review while the second ran.
- Backup of the code before this: `board/code-backup/main.before-same-session.js`.
- The person wants that list limited to the task's project (Project field). `agentChoices(space, project, registry)`
  keeps an agent when its space is named like the project, or its pane's cwd is inside the project's saved folder
  (the deepest saved project wins, so a nested project's agents don't show for the outer one). No project on the
  task: all agents. The popup gets the registry in `props.startMenu.registry`; the "Start with…" button is enabled
  only when the project has a running agent (or a place for a new session), and re-reads the typed project on click.
  Backup: `board/code-backup/main.before-project-filter.js`.
- Agent names on the board (Start with… list, toasts, queue line, New task for…) are the Agents list's: `agentNames()`
  in board/main.js copies `clean()`, `leadPanes()`, `title()` and the label/detail rules of `mods/my-agents/main.js`
  (grouped-by-space row). Change both together.

## To do order: newest on top (2026-12-02)

- The person wants new tasks at the top of To do: `sorted()` orders To do by `created` descending (after the
  "needs you" / "check" ranks). Other columns keep the oldest first. Backup: `board/code-backup/main.before-todo-order.js`.

## Runs: several tickets for one agent, one by one (2026-12-02)

- To do cards (not queued yet) have a tick box; ticked cards show "Queue 1", "Queue 2"… in the order ticked (the person
  asked for exactly these labels) and an accent border. Key X ticks the card picked with j/k, Esc drops the pick; commands
  `board.pick` / `board.run`. Changing the project filter clears the pick. `this.picked` lives in memory only.
- A bar under the columns: "N picked · order · Clear · Run one by one with…". It opens the same "Start with…" popup
  (props `startMenu.more` = the tasks after the first). One agent does them all (the person chose one session for all,
  for now), so the picked tasks must share a project (else the button is off with the reason).
  - Running agent: the first task is handed over (`handOver`), the rest go to its queue (`queueBehind`: `queued:` +
    increasing `queued_at`). New session: after the new terminal is known, the rest are queued for it.
- The rule the person set: **the next task starts only on a clear signal that the one before is finished.** So:
  - `autoMove` never moves a task In progress -> Review while its agent has queued tasks; only the agent's own
    `column: review` (or the person's Review button) ends it. An agent that stops with a question keeps the task in
    progress and the queue waits. The last task of a queue (nothing behind it) follows the old automatic rule.
  - `handOver` sends "now" only when the agent is free AND has no board task in progress (`holdingAgents()` reads the
    files); otherwise the task is queued. The popup shows "queue · after its task" for such agents.
  - Tasks sent from a queue (and a run's first task) get a longer message (`startMessage(path, true)`): set
    `column: review` only when completely finished; ask and leave the column if an answer is needed. No quotes or
    semicolons in it (it also travels as a command-line argument).
  - A held queue: the In progress card shows a "QUEUE WAITS" box, and one toast per stop (`warnHeld`, deduped between
    board copies through shared `board.held`).
- Queued cards sort to the top of To do (by agent, then queue order), show "Queue N" (place in that agent's queue) and
  a line "for <agent> · <what it waits for>" with ↑ / ↓ (trade places: `moveQueued` re-deals `queued_at`) and ×.
- Tested live with fake agents (pwsh printing `ESC ] 7501 ; state=idle|working|done BEL`, plain `state=X` only;
  ReadLine): run of 3 on a running agent and on a new session, order kept, the queue held 40+ s while the agent sat on a
  question and moved on after it set `column: review`; a task given to a holding agent was queued; reorder; the person's
  Review released the queue. Backup of the code before this: `board/code-backup/main.before-multi-queue.js`.

## Test tickets: models no higher than Sonnet (the person's rule, 2026-12-02)

- Any test ticket (a task made only to try the board, its queue or agents) that is run by a real agent must use Sonnet
  or Haiku, never Opus or Fable (`claude --model sonnet`; in "Start with…" pick the model, not Default). A fake agent
  (a script that only reports states) needs no model.

## Settings in git: private GitHub repo `dgelios/herdr-config` (2026-12-02)

- This folder is a git repo (branch `main`) so the person can use the same setup on another computer.
  `.gitignore` is a whitelist: only their own files are tracked (settings.json, keys.json, AGENTS.local.md,
  `layouts/my-*.json`, `layouts/.state/`, `mods/board`, `mods/my-*` without the app-written `*.d.ts` /
  `jsconfig.json`, `data/board`, `board/`, personal themes, and `AGENTS.md` at the person's request). Shipped
  layouts/mods and Herdr's bookkeeping are not. Herdr rewrites `AGENTS.md` on every start, so it changes with each
  Herdr update; on a rebase conflict that touches only `AGENTS.md`, `sync.ps1` keeps this computer's copy.
- A new personal mod or layout must be named `my-*` (or get a line in `.gitignore`), or it won't sync.
- `sync.ps1` commits everything ("Sync from <COMPUTERNAME>"), pulls with rebase (`--autostash`) and pushes.
  It runs by itself, hidden, at logon and every 3 hours (the person found 15 minutes too often): Windows task "Herdr settings sync", registered by
  `sync-schedule.ps1` (run once per computer; `conhost --headless pwsh ... -Quiet`). The person wanted the repo
  updated often, half-done work included. Log: `sync.log` (not synced); a failure in the background shows a
  Windows notification. Don't commit or push on your own beyond that; running `sync.ps1` when asked is fine. `README.md` has the new-computer steps (in Ukrainian).
- `.gitattributes` has `* -text`: files stay byte-for-byte, no line-ending conversion.

## Priority (2026-12-02)

- Four states: High, Medium, Low, none. **Medium is the default** (the person asked): a task file without a `priority:`
  line is Medium, and Medium is never written. Written lines: `priority: high` / `low` / `none` ("none" = taken off on
  purpose). `normal`, `p2`, `urgent`, `Low`… are read and rewritten to the plain word.
  `PRIORITIES`, `NO_PRIORITY`, `DEFAULT_PRIORITY`, `priorityOf()`, `priorityColor()`, `PRIORITY_CYCLE` in `mods/board/main.js`.
- Colors, as the person asked: High = red (theme `ansi1`) pill plus a red bar on the card's left edge when no agent state
  colors it; Medium = yellowish (`ansi3`); Low = light blue (`ansi6`) and a quieter title in To do; none = a dim flag
  icon. Icons `mods/board/prio-*.svg`. Not shown in Done.
- Changing it (the person asked for a dropdown, on the card and in the opened task): a click on the pill/flag opens a
  popup (the board mod itself, props `{priorityMenu: {id, file, current}}`, 190x144): High, Medium, Low, a line, No
  priority, a check on the current one. The popup writes the task's file itself (`pickPriority` -> `writeTask`); the board
  shows it from the file. The opened task has the same pill, bigger (`priorityButton(task, t, id, true)`).
  Key P on the card picked with j/k still steps medium -> high -> low -> none (`PRIORITY_CYCLE`, `setPriority`).
- To do order: queued tasks, then High, Medium, none, Low; newest first within each. Other columns keep their order.
- Backup of the code before this: `board/code-backup/main.before-priority.js`.

## Start window: who, model, effort in one place (2026-12-02)

- The person asked for effort and for a more convenient "Start with…". The chain of popups (agents -> models) is
  gone: "Start with…" (opened task, ▷ on To do cards, "Run one by one with…") opens **one dialog** (the board mod,
  props `{startMenu}`, `kind: "dialog"`, `modal`, 800x500) with three columns and a footer:
  - **Who does it**: "New session" (installed agents; each shows its last model · effort) and "Running agents · the same
    session" (as before: free = send now, busy = queue). One row is always picked (`currentWho()`): the agent started
    last time, else the first installed, else the first running agent.
  - **Model**: Default (beside it what the agent's own settings say: `~/.claude/settings.json` `model`, Codex
    `config.toml` `model`) and the agent's list; a search field only for long lists (over 8: OpenCode).
  - **Effort**: Default (beside it Claude's `effortLevel` / Codex's `model_reasoning_effort`, else the model's own usual
    level) and the levels **that model** takes. A running agent, or an agent outside `MODEL_AGENTS`: a note instead.
  - Footer: what will start in words, Cancel, Start (Enter; "Send" / "Queue" for a running agent). With search words
    typed, Enter first takes the first model found. Esc closes.
- Remembered in shared `board.last-start` `{ agent, picks: { <agent key>: { model, effort } } }`, written on Start only;
  the window opens on it, so the usual start is "Start with…" then Enter. The old `board.last-model` only seeds it.
- How effort is passed (`argvFor(agent, model, effort)`; each checked live, the agent's screen showed the level):
  - Claude Code: `--effort low|medium|high|xhigh|max` (any model).
  - Codex: `-c model_reasoning_effort=<level>` (bare value, no quotes); levels per model from
    `~/.codex/models_cache.json` `supported_reasoning_levels` (some have `ultra`).
  - Antigravity: `agy models` lists one model once per effort (`gemini-4-hydrogen-high`). The board folds them into one
    model with levels (`groupByEffort`, `variants`): model + effort = `--model <that listed id>`, model alone =
    `--model <base id>`, effort alone = `--effort`. Never `--model <id with effort>` together with `--effort`: they
    cancel each other and the agent falls back to its default (tested).
  - OpenCode: `"model": "provider/model#level"` in the inline config (needs `--standalone`, as before). Models and their
    levels ("variants") come from `opencode api GET /api/model` (JSON, about half a second; ids match `opencode models`,
    which stays as the fallback without levels). No effort without a model.
- Not tried by hand by the agent that built it (it can't click in the window): clicks on rows and Enter. Screenshots
  of every state were checked through a throwaway mod that opened the dialog with test props (removed afterwards).
- Backup of the code before this: `board/code-backup/main.before-effort.js`.

## "New task" from anywhere; agents add tasks too (2026-12-02)

- **Ctrl+Shift+A** (`keys.json` global: `"ctrl-shift-a": "mod.open:board"`) or the palette's **"Task board: new task"**
  (`mods/board/mod.json` palette entry, `mod.open {name: "board"}`) opens a small dialog; the board needn't be open.
  `mod.json` now has `"overlay": {"kind": "dialog", "width": 540}`, so `mod.open board` means this dialog (pressing the
  key again closes it). In `main.js`, `isNewTaskDialog(props())`: the board opened as an overlay with none of
  `startMenu` / `quickTask` / `priorityMenu` / `open`, or with `props.newTask` (`{title?, project?}` to fill in).
- The dialog: title field (focused), Project field + chips (projects tasks use, most used first, then the saved ones;
  "No project"), Cancel / "Add to To do". Enter in either field adds; Tab switches fields; Esc closes. A typed project
  that differs only in case becomes the known one. Over 80 chars: shortened title, whole text as description. It
  writes the file itself (To do, newest on top), toasts "Added to To do", closes.
- Default project = `spaceDefaultProject(registry)`: a saved project named like the shown space, else the saved
  project whose folder holds the focused terminal's cwd (or the space's folder; deepest wins), else the space's name
  ("~" = none). The board's own "+" field (filter "All") uses the same function now.
- Agents: `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md` (sub-bullet "Adding a task" under Task board) explain the file
  format and ask an agent that notices a separate problem to put it in To do (no `agent:` line, check for duplicates,
  mention it in its report). The task-file note (`NOTE`) got one sentence about it too, so agents without those files
  (OpenCode, Antigravity) see it in any board task; changing `NOTE` rewrote all task files once, as designed.
- Tested: dialog screenshot; saving (a temporary auto-submit, removed); a Haiku helper given a made-up side problem
  created a correct To do file from the CLAUDE.md text alone (test file deleted). Not tried by hand: typing, Tab, clicks.

## Board: Review filter (2026-12-02)

- Header button "Review N" (next to Focus), key R, palette "Task board: Review…" (`board.review`): `reviewMode`
  shows only the Review column with every project's review tasks (ignores the project filter; cards show the
  project badge). The project chips/add row are replaced by a bar with "Whole board". R / Esc / the button leave.
  Not remembered between restarts. Backup before: `board/code-backup/main.before-review-filter.js`.

## Board: 50 ms draw limit (2026-12-02)

- Herdr stops a mod's `render()` after 50 ms (events/tasks: 500 ms; herdr-app `crates/herdr-shell/src/engine/quickjs/sandbox.rs`)
  and shows "This view could not be re-rendered; showing the last version that worked — interrupted" until a draw succeeds.
- The board drew in ~45–50 ms (each To do card computed "Start with…" twice: `lastStartText()` parses the 67 KB
  shared `board.model-lists`, `agentChoices()` reads panes/agents). Now `memo(key, f)` caches such per-draw answers
  (`drawCache`, only during `render`), the card builds its start/go buttons once, `agentStates` calls `panes()` once.
  Measured 45 → 11 ms with 21 tasks. Keep per-card work cheap; anything the same for every card goes through `memo`.
- 2026-12-08: with ~60 tasks it was back at ~52 ms (interrupted). Per card, ~19 ms of the draw went to regexes over each
  description/progress (preview, last progress line, Result, checkbox count). Now `derived(task)` keeps those per task id
  (worked out again only when its texts change), and each column is sorted once per draw (`columnTasks`, kinds and groups
  worked out once per task in `sorted`). Measured 52 → 25 ms with 62 tasks. How it was measured: a temporary
  `globalThis` mark list filled in `render`/`card` (`performance.now()` exists) and written to a file from `tick`; remember
  that a mod draws only while shown, so open the board tab before measuring.

## Agents that quit but left their shell open (2026-12-03)

- Agents start as `pwsh -NoExit -Command "& 'claude' …"`. When the agent ends, PowerShell stays and Herdr keeps the agent's
  last status ("idle"), so `agents()` still lists it as a free agent (a Windows limit of herdr-core, see `hc --skill`).
- The board tells them apart: `quitAddresses()` in `mods/board/main.js` — a live terminal whose `foreground` is its own first
  process (`foreground.pid === pid`) and a shell (`SHELLS`: pwsh, powershell, cmd, bash…). While an agent runs a tool its own
  process stays in front (checked for claude.exe, opencode.exe, agy.exe). Herdr sees the change in under a second.
- `liveAgents()` (agents() without those) is used for: the queue (`dispatchQueue`, plus a re-check before sending), "Start with…"
  running agents (`agentChoices`), "New task for it", card states (`agentStates`: shows "agent exited", no auto-move to Review),
  queue lines ("agent quit: take it out, start it again"). `handOver` refuses such an agent ("quit" outcome, a toast).
  Names (`agentNames`), `warnHeld`, `autoLink` and the new-session wait still use plain `agents()`.
- Tested live with a fake agent (node printing OSC 7501, then exiting into PowerShell): a queued task stayed queued 25 s; once the
  agent ran again in the same terminal, the queue sent it at once. Backup: `board/code-backup/main.before-exited.js`.
- The sidebar Agents list (`mods/my-agents`) still shows such terminals as agents (a To do card was added for it).

## Tasks whose agent is gone: "without agent", Continue with…, resume (2026-12-03)

- A task In progress whose `agent:` terminal is closed or quit back to its shell is "lost" (`kindOf` -> `"lost"`, red =
  theme `ansi1`, `lostColor`): red bar and border, a "NOBODY WORKS ON IT" box with **Continue with…** and **Back to To do**,
  "N without agent" in the board header and the In progress column, NEXT MOVE when no agent waits for an answer, sorted right
  after "needs you", Focus mode keeps it. Grace: an agent started less than 90 s ago (`started:`) shows "starting", not lost.
- Moving any task to To do (any button) releases its agent: `agent:` goes to the new header line `past_agents: t3w, t59`
  (`setAgent` / `releaseAgent`, also used by every hand-over), so who worked on it isn't lost. The opened task shows
  "Worked on it before: …".
- `session: claude:<uuid>`: the board now starts Claude Code with `--session-id <uuid>` and writes it; hand-overs to running
  agents clear it (their conversation is found by search instead).
- Continue mode of the start window (`openStartMenu(..., cont)`, props `startMenu.cont`; on for any task someone worked on,
  so its button reads "Continue with…"): header "Continue task", the first message is `continueMessage` (read the file and
  Progress first, then go on). On top: "Its earlier conversation · resume it" — `findConversation()`: the known `session:` file,
  else a PowerShell search of `~/.claude/projects` and `~/.codex/sessions` (*.jsonl changed since the task was created, that
  name `--<id>.md`), each checked by `handedIn()`: the task must come in a typed user message, not a tool's output. Resume =
  `claude … --resume <id>` / `codex resume --no-daemon … <id>`, in the folder the conversation started in, with
  `resumeMessage`. The tasks queued for the gone agent go along (`openContinue` passes them as `more`).
- A queue whose agent is gone: one toast per agent (shared `board.lost-queues`, skipped for terminals under 2 min old); the
  first queued card has ▷ "Give these N to another agent…" (2+) and × "Take all out".
- Tested live (Haiku only): lost cards, NEXT MOVE, the queue toast; a Claude conversation resumed from the board (it saw its old
  history, got the message, set `column: review`); a new continue session got `--session-id` and the message; both files got
  `past_agents`, `session`, the new `agent`. The search found the right conversation out of 8 that mention a task id, in about
  0.7 s. Codex resume was not tried with a real Codex conversation (none had a board task); its file format was checked.
  Clicks themselves weren't tried (an agent can't click): the window was opened and started through a temporary test hook.
  Backup: `board/code-backup/main.before-lost.js`.
- Mind: a mod folder must get its `mod.json` before `main.js`, or Herdr docks it into the shown layout (happened with a test mod;
  `layouts/my-main.json` was restored from git).

## Refine: a plan before the work; subtasks (2026-12-08)

- "Refine…" (opened task in To do, top row; a wand icon on To do cards that have no plan yet; "Refine again…" once they
  have one) opens the start window in refine mode (props `startMenu.refine`): header "Refine task", the same who / model /
  effort columns, button "Refine". Running agents are offered only when free (no board task in progress, no other plan).
  Its own memory: shared `board.last-refine` (a plan may be made with another model than the work; falls back to
  `board.last-start`).
- The planner gets `Herdr refine: <path> - prepare this task, do not do it yet. Its id is <id>. Read <mods/board/refine.md> …`
  (its own prefix, so CLAUDE.md's "Herdr task:" rule and `findConversation` don't take it for the work). The guide
  `mods/board/refine.md`: rewrite only the description into Goal / Steps / Done when / Needs from you (Ukrainian tasks:
  Мета / Кроки / Як перевірити, що готово / Що потрібно від мене), questions as `- [ ]` under the last one (answered:
  `- [x] … → answer`, nothing: `- Нічого`), split a task with several results into 2–7 subtask files with `parent: <id>`,
  then `refine: ready`; never touch `column:` / `agent:` or the project. `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md`
  got a "Preparing a task" line about it.
- Header lines: `refine: working | ready | approved`, `planner: <terminal>` (written only while in To do), `parent: <id>`;
  `started:` is kept in To do while a plan is being made. The task stays in To do the whole time; its file isn't renamed
  while planning (`rename` skips it: the planner has the path).
- Board side: `inPlanning(task)` (To do, no agent, refine working/ready) and `planningAgent(task)`; `agentStates` follows
  the planner like an agent (spinner, blocked, gone), `planKind` → `working` / `you` (blocked, or open questions with the
  planner still there) / `plan` (to approve; also when the planner is gone or stopped without `ready`). Cards: a plan box
  (MAKING A PLAN · PLAN · N QUESTIONS FOR YOU + Answer · PLAN READY + Approve plan / Open plan · PLAN NOT FINISHED);
  header "N plans to approve"; NEXT MOVE shows a plan's first question with Answer (opens the task).
  Opened task: the plan panel with an answer field (Enter → `hc send` to the planner with `replyMessage`, refine back to
  `working`), Approve plan / Approve anyway, Go to agent; the description reads as formatted Markdown with "Edit" once a
  task has `refine:`. Approved: "PLAN APPROVED" box with Start with… and "Run N subtasks one by one with…"; a green
  "Plan" badge on the card. A planner making a plan counts as busy for queues (`holdingAgents`, `dispatchQueue`).
- After Approve, Start with… offers the session that made the plan first (props `startMenu.planner`; preselected when
  free, marked "made its plan"). The start message of an approved plan (or a subtask) adds "Its plan is approved: follow
  its steps, and before you finish go through its list of checks" (`planned(task)`).
- Subtasks: "3 of 5 subtasks" badge (done = column done + archived ones: `scanArchive` reads `board/archive` once per file,
  the watch rescans on archive changes), "Part of “…”" line on the subtask (clickable in the opened task), a Subtasks list
  in the opened task (click opens one), "Run N one by one with…" = the existing run/queue with the parent's planner first.
  In To do a subtask sorts right under its parent. A `parent:` holding the parent's `created` number (Haiku did that once)
  is read as that task.
- Tested live with Claude Code Haiku (the test-ticket rule): a vague 3-feature task came back with all four sections,
  4 questions with assumptions, the original text under Notes; an answer typed in (as the board sends it) ticked the
  questions and split it into 3 subtask files; repeated planners found the existing subtasks and didn't duplicate them.
  Card/opened-task/start-window states were checked on screenshots with fake planners (pwsh printing OSC 7501).
  Not tried by hand: the clicks themselves (Approve, Send, Refine in the window).
- Watch out when testing: a board pane opened with test props (`tab.new {mod: "board", props: {startMenu: …}}`) re-runs
  `init` on every save of `main.js`; an auto-start hook in such a pane started a new agent on each save. Close test panes
  before editing, and never leave an auto-start hook in.
- Backup of the code before this: `board/code-backup/main.before-refine.js`.
- **Study first (2026-12-08, asked by the person):** a plan must come from studying what the task touches, not from its
  text alone. refine.md now has three stages: understand the task (kind, project via `board/projects.json`, every clue),
  study it (the project's AGENTS/CLAUDE/README, the files the clues lead to, git log, related board tasks, every link),
  then write the plan with a new section `## What I found` / `## Що я з'ясував` right after Goal (what it touches, how it
  works now, files as links, what couldn't be checked); questions only for what reading can't answer, each saying what was
  checked. New header value `refine: studying`: the board writes it at the start (`giveRefine`, `startWith`), the planner
  sets `working` when it starts writing, then `ready`. `making(task)` = studying or working (replaces every
  `refine === "working"` check: queues, `planKind`, PLAN NOT FINISHED); the card says STUDYING THE TASK, then MAKING A PLAN.
  An answer sent from the opened task still sets `working`. The Refine window always opens with Claude on Sonnet
  (`REFINE_MODEL`; effort and the other agents' picks still come from `board.last-refine`): Haiku studied too shallowly.
  Backups: `board/code-backup/main.before-study.js`, `board/code-backup/refine.before-study.md`.

## "Copy session link": point an agent in another space at a session (2026-12-17)

- The person wanted to reference one agent's session from an agent in another space. "Copy session link" is in the
  Agents list's agent right-click menu (my-menu `agent`, popup height 152 → 184), in the terminal right-click menu
  (my-menu `pane`, any terminal) and as a link button on hover in the pane header (`my-pane`). It copies one line and
  shows a toast "Session link copied":
  `Herdr session t84: <...>.jsonl` (shortened 2026-12-23, the person wanted the bare minimum; how to use it is in the
  global instructions below). Without a conversation file: `Herdr session t84: <program> "<name>" (<folder>)`.
- Built in `mods/my-menu/session-link.js` (`sessionLink(address)`), with an identical copy in `mods/my-pane/session-link.js`
  (keep both the same). How the conversation is found:
  - Claude Code: `hc get <t> --json` gives the foreground process pid; `~/.claude/sessions/<pid>.json` holds its current
    `sessionId` (follows /clear and /resume) and session name; fallback: `--session-id` / `--resume` in the command line.
    File: `~/.claude/projects/<start folder, non-alphanumerics → "-">/<id>.jsonl` (else searched in every project folder).
  - Codex keeps no per-process file: the newest `~/.codex/sessions/YYYY/MM/DD/rollout-…-<uuid v7>.jsonl` begun after the
    terminal started, `originator: codex-tui`, same folder. Only when no other live Codex works in that folder (a wrong
    conversation is worse than none); `codex resume <id>` in the command line is used as is.
  - OpenCode (2026-12-23) keeps all sessions in one database, so the line gives a command: `Herdr session t8s: opencode
    session export <id>`. The id is matched through `opencode session list` by the terminal title (`OC | <title>`) and the
    folder; several sessions that fit → no id. OpenCode reads `~/.claude/CLAUDE.md` while `~/.config/opencode/AGENTS.md`
    does not exist, so it needs no instructions of its own.
  - Other agents, shells, other machines: the line names the terminal only.
- The terminal menu opens at a fixed 260 px: rows shrink to 28 px with 8 items and 26 px with 9+ so the last one fits.
- `~/.claude/CLAUDE.md` and `~/.codex/AGENTS.md` got a line under "Working with other agents": given "Herdr session <t>: …",
  search/read the conversation file or `hc read` its screen; `hc send` only when the user asks.
- Tested: links for a Claude, a Codex and a shell terminal came out right (~50–60 ms); a Haiku helper given only the link
  found the conversation and summed it up correctly. Not tried by hand: the clicks themselves, and the menus' look (opening
  test popups on the person's screen while they typed was stopped on purpose).

## Board: drag cards between columns (2026-12-21)

- Hold the left button on a card and drag it over another column; the card moves only when the button is let go there
  (`setColumn`, so the same rules as the buttons: back to To do releases the agent). Nothing is written while dragging.
- Code (all in `mods/board/main.js`): `this.drag = { id, from, x, y, moved, over, blocked }` and `this.dragEndedAt` in `init`;
  `startDrag` (card `on_mouse_down`), `dragMove` (root `on_window_mouse_move`: 6 px threshold, cancels when the button is no
  longer held), `endDrag` (root `on_window_mouse_up`: the only place that decides), Esc at the top of `key()` cancels.
  Columns have `id` `colbox-<id>`; their `on_mouse_move` sets `drag.over`, `on_hover(false)` clears it.
- Look while dragging: the card stays in place at 40% opacity, the column under the pointer (not the source one) gets an
  accent border, a faint accent fill and a "Move here" box on top; `cursor_grabbing` on the root and the cards.
- A card whose agent is `working` (`kindOf`) can't be dragged: past 6 px a warning toast "An agent is working on this task"
  shows and the drag is forgotten; `endDrag` checks again (the agent may have started meanwhile). Waiting / stopped / gone
  agents don't block. The buttons on the card are not affected.
- The click that ends a drag doesn't open the task: `card` `on_click` returns when `this.drag?.moved` or within 400 ms of
  `dragEndedAt` (event order isn't guaranteed). A click without moving 6 px still opens it.
- 50 ms rule: `cx.notify()` only when the drag starts, `over` changes, or it ends — not on every move. No card copy under the pointer.
- Off in Review mode and in an opened task. In the narrow board (columns stacked) it works too, but it doesn't scroll by itself.
- Header hint got "· drag a card to move it" (truncates when the panel is narrow).
- Backup before the change: `board/code-backup/main.before-drag.js`. The file is CRLF: keep it so when editing from a script.
- Checked: `herdr-app check`, `herdr-app status` (no errors), a screenshot of the board. The dragging itself (a pointer in the
  window) is for the person to try by hand.

## Folder button opens the folder its name shows (2026-12-23)

- `>_` on a space header in `mods/my-agents` used `sp.folder` (where the space was made), while the name follows the
  first terminal's live folder. Now `spaceFolder(sp)` finds the folder the name stands for: the live folders, then
  `sp.folder`, and their parents; no match → the first live folder. Agent rows still use the agent's own live folder.

## Agents list groups by the folder an agent runs in (2026-12-24)

- Herdr names an unnamed space after its git repo, so `cd F:\Corsair_sources\olympus_mcp; claude` sat under
  "Corsair_sources". Now `mods/my-agents/folders.js` (`folderGroups`, no "herdr" imports, testable in node) puts each agent
  under the header of its live folder (`panes()[i].cwd`, exact folder, same machine): its own space's, another space's,
  else a new header right after its space (id `dir-…`, no space behind it: click = its first agent, no right-click menu).
- When none of an unnamed space's terminals is in the folder its name stands for, its header shows the first agent's
  (else first terminal's) folder name instead. A typed space name always stays; if no folder has that name ("Mail"),
  its agents stay under it wherever they run.
- Display only: terminals stay in their real spaces and tabs (tab bar, board, side by side go by those).
  It replaced `spaceFolder` (the section above); headers have a tooltip with the full folder.
