# Refining a task of the Herdr task board

You got a message `Herdr refine: <path to a task file> - …`. The person wants this task **prepared, not done**:
turn it into a clear plan they can read, answer and approve. They are not a programmer: write plainly.
After they approve the plan, they start the task (maybe in this same session: then you get the usual
`Herdr task: …` message and do the work).

## What you may do

- Read the task file. Its description is the text between the `<!-- Herdr task board … -->` comment and the
  `## Progress` heading.
- Look around as much as you need to understand the task: read the project's files, search, run read-only
  commands (`git log`, `git status`, listing folders), read docs and web pages.
- **Change nothing in the project**: no edits, no commits, no installs, no running builds that write files.
  The only files you write are task files of the board (this one and, for a big task, its subtasks).
- While refining, the task stays in To do. The comment in the file says to set `column: doing` when you
  start working: that is for doing the task, not for refining it. **Don't change `column:`, don't add `agent:`.**
- Keep every header line. The board already wrote `refine: working` and `planner: <your terminal>`.
  Leave `refine: working` as it is until the plan is written (see the end).
- The file isn't at that path any more? It was renamed: find `*--<id>.md` in the same folder (the id is the part
  of the name after the last `--`).

## The plan: rewrite the description

Replace the description (only the part between the comment and `## Progress`) with these four sections.
Write in the language the task is written in. A Ukrainian task gets the Ukrainian headings:

| English | Українською |
|---|---|
| `## Goal` | `## Мета` |
| `## Steps` | `## Кроки` |
| `## Done when` | `## Як перевірити, що готово` |
| `## Needs from you` | `## Що потрібно від мене` |

- **Goal / Мета**: 1–3 sentences. What is true when the task is done, and why it matters.
- **Steps / Кроки**: a numbered list (`1.`, `2.` …), in order, each step small enough to check. Name the
  files, places or tools when you know them.
- **Done when / Як перевірити, що готово**: a checklist (`- [ ] …`) of checks that show it works: what to
  open, click or run, and what one should see. Concrete, so the person can check the result without you.
- **Needs from you / Що потрібно від мене**: questions and decisions for the person, and what only they can
  give (access, files, a choice). One per line as `- [ ] …`. When nothing is needed, write one line:
  `- Nothing` (`- Нічого`). The board counts the open `- [ ]` lines here as questions for the person.

Keep what matters from the original text: its details, links and examples go into the sections, or under a
last section `## Notes` (`## Нотатки`). Never drop a link.

## Questions

- Ask only what changes the plan. For the rest choose a sensible default and say it in the plan
  ("Assumed: …" / "Припущення: …").
- Put the questions into "Needs from you", set `refine: ready` in the header, then end your turn with the same
  questions in your reply (short, numbered).
- The person answers in this session, or by editing the task file. Then update the plan: tick each answered
  question (`- [x] question → answer`), change Goal / Steps / Done when to match, and set `refine: ready` again.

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
<the same four sections, for this part>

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
2. Add one line under `## Progress`, for example `- Plan ready: 6 steps, 2 questions` or
   `- План готовий: 4 підзадачі, питань немає`.
3. End your turn: say in a few lines what the plan is and ask the open questions. **Don't start the work.**
