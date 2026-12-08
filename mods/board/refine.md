# Refining a task of the Herdr task board

You got a message `Herdr refine: <path to a task file> - …`. The person wants this task **prepared, not done**:
turn it into a clear plan they can read, answer and approve. They are not a programmer: write plainly.
After they approve the plan, they start the task (maybe in this same session: then you get the usual
`Herdr task: …` message and do the work).

Work in three stages, in this order. **Never write the plan from the task's text alone**: a plan is only as good as
what you learned about the thing it changes.

1. **Understand the task**: what it asks and what it touches.
2. **Study what it touches**: the project, its files, how it works now.
3. **Only then write the plan** into the task file, built on what you found.

## What you may do

- Read the task file. Its description is the text between the `<!-- Herdr task board … -->` comment and the
  `## Progress` heading.
- Read anything you need: the project's files, search, run read-only commands (`git log`, `git status`,
  `git show`, listing folders), read docs and web pages, read tickets through the tools you have.
- **Change nothing in the project**: no edits, no commits, no installs, no running builds or tests that write files.
  The only files you write are task files of the board (this one and, for a big task, its subtasks).
- While refining, the task stays in To do. The comment in the file says to set `column: doing` when you
  start working: that is for doing the task, not for refining it. **Don't change `column:`, don't add `agent:`.**
- Keep every header line. The board already wrote `refine: studying` and `planner: <your terminal>`.
  You change only `refine:`, as the stages below say.
- The file isn't at that path any more? It was renamed: find `*--<id>.md` in the same folder (the id is the part
  of the name after the last `--`).

## Stage 1: understand the task

Read the description (and Progress, if someone already worked on it) and work out:

- **What kind of task it is**: a bug to fix, something new to add, a change to how something works, a question to
  research, a setting to change, a document to write.
- **Which project and which part of it**. The project is the header's `project:`. Its folder is in
  `~/.config/herdr-app/board/projects.json` (`name` → `folder`). Not listed there: you were most likely started in
  it (your working folder); otherwise look for a folder with that name, and if you can't find it, ask.
- **Every clue it gives**: names of screens, buttons, functions, files, commands, error messages, links, tickets,
  people, other tasks. Each is something to look up in stage 2.

## Stage 2: study what it touches

Go to the project and learn how things are now. Read only, change nothing.

- **The project's rules**: its `AGENTS.md`, `AGENTS.local.md`, `CLAUDE.md`, `README` (the ones that exist). They say
  how the project is built, what not to touch, how to check a change.
- **The part the task touches**: search for the clues from stage 1 (names, texts, error messages) and read the files
  you find. Understand how it works now: where it starts, what it calls, where the thing to change lives.
  For a bug: find where it goes wrong and why, as far as reading can tell.
- **Its history**: `git log` of those files (what changed lately, and why), when it helps.
- **Related tasks on the board**: other files in the task folder about the same thing: duplicates, earlier tries
  (their Progress says what was found), its parent (`parent:`) or its subtasks (files with `parent: <its id>`).
- **Every link and ticket** the task gives: open and read it. One you can't open goes into "Needs from you".
- A task that isn't about code (research, a setting, a document): study its subject the same way: the docs, the
  current settings, the tools it names.

How far to go: until you can name **where** each step of the plan changes something and **how you'd check it**, and
you have answered yourself every question that reading can answer. Don't read the whole project: start from the
clues and follow what they lead to. If your tool can start helper agents for a wide search, you may use them;
read the key files yourself.

When you know enough, set `refine: working` in the header (instead of `refine: studying`): the board then shows
that you write the plan.

## Stage 3: the plan: rewrite the description

Replace the description (only the part between the comment and `## Progress`) with these sections, in this order.
Write in the language the task is written in. A Ukrainian task gets the Ukrainian headings:

| English | Українською |
|---|---|
| `## Goal` | `## Мета` |
| `## What I found` | `## Що я з'ясував` |
| `## Steps` | `## Кроки` |
| `## Done when` | `## Як перевірити, що готово` |
| `## Needs from you` | `## Що потрібно від мене` |

- **Goal / Мета**: 1–3 sentences. What is true when the task is done, and why it matters.
- **What I found / Що я з'ясував**: what stage 2 found, as 3–10 short bullet points in plain words:
  - what the task touches (the project, the part, the kind of task);
  - how it works now, and for a bug where it goes wrong;
  - the files and places involved, as links `[name](<C:/full/path/file>)`, with what each one does;
  - related tasks and past changes worth knowing;
  - what you could not find out or check, and why.

  No guesses dressed as facts: say "probably" where you aren't sure.
- **Steps / Кроки**: a numbered list (`1.`, `2.` …), in order, each step small enough to check. Each step says
  where it changes something (the file, the screen, the setting) from what you found.
- **Done when / Як перевірити, що готово**: a checklist (`- [ ] …`) of checks that show it works: what to
  open, click or run, and what one should see. Concrete, so the person can check the result without you.
- **Needs from you / Що потрібно від мене**: questions and decisions for the person, and what only they can
  give (access, files, a choice). One per line as `- [ ] …`. When nothing is needed, write one line:
  `- Nothing` (`- Нічого`). The board counts the open `- [ ]` lines here as questions for the person.

Keep what matters from the original text: its details, links and examples go into the sections, or under a
last section `## Notes` (`## Нотатки`). Never drop a link.

## Questions

- Ask only what changes the plan and what you could not find out yourself. Before you ask, look: what the
  project's files, history or links can answer is not a question for the person. For the rest choose a sensible
  default and say it in the plan ("Assumed: …" / "Припущення: …").
- With each question, say in a few words what you already checked or why it matters
  (`- [ ] Export to CSV or Excel? The report screen has both buttons, only CSV works now.`).
- Put the questions into "Needs from you", set `refine: ready` in the header, then end your turn with the same
  questions in your reply (short, numbered).
- The person answers in this session, or by editing the task file. Then look into what the answer touches if
  you haven't yet, and update the plan: tick each answered question (`- [x] question → answer`), change
  What I found / Goal / Steps / Done when to match, and set `refine: ready` again.

## A big task: split it into subtasks

When the task has several separate results, or would take more than about 8 steps, split it into 2–7
subtasks that can each be done and checked on their own, one after another. For example, a task asking for
a search, an export and a report is three subtasks. Don't wait to be asked: splitting is part of the plan.

For each subtask, create a new file in the same folder as the task file, named
`<project>--<title>--<id>.md`: `<project>` and `<title>` as short slugs of lower-case Latin letters, digits and
dashes (Cyrillic transliterated), `<id>` new and unique, lower-case letters and digits only (for example the
current Unix time in ms, plus a letter per subtask: `1796717538493a`). Its content:

```
---
title: <short title of this part>
project: <the same project as the task>
column: todo
created: <Unix time in ms: a larger number for each next subtask, in the order they should be done>
parent: <the task's id: the message gives it ("Its id is …"); it is also the end of the task's file name>
---
<the same sections, for this part; its "What I found" only what this part needs>

## Progress
```

- `parent:` is the task's **id**, not its `created` number: for `herdr-app--fix-login--mx6da8pc74xn.md` it is
  `parent: mx6da8pc74xn`.
- Don't write `refine:` or `planner:` in subtasks: approving the task's plan covers them.
- In the task's own Steps, list the subtasks in order, one step each (by their titles). Its "Done when"
  checks the whole.
- The board shows "N of M subtasks" on the task's card and runs the subtasks one by one when asked.
- Refining a task that already has subtasks (files with `parent: <its id>`): update those files instead of
  making new ones. Delete a subtask file only if the person agreed.

## When the plan is written

1. Only now, after the description is rewritten (and the subtask files exist), set `refine: ready` in the header
   (instead of `refine: working`). Not earlier: the board takes `ready` as "the plan is there to read".
2. Add one line under `## Progress`, for example `- Plan ready: studied 6 files, 6 steps, 2 questions` or
   `- План готовий: вивчив 4 файли, 4 підзадачі, питань немає`.
3. End your turn: say in a few lines what you found, what the plan is, and ask the open questions.
   **Don't start the work.**
