---
title: Check why Hub accepts a mismatched cpu-arch constraint
project: Corsair_sources
column: todo
created: 1798040548294
---
<!-- Herdr task board. Agent: as soon as you start working on this task, change "column: todo" to "column: doing" in the header above, add the line "agent: <the value of $HC_TERMINAL_ID>" to it (your terminal's address, e.g. agent: t17; skip it if that variable isn't set) and save the file. When you have finished the work, set "column: review": the person checks the result. Set "column: done" only after the person has reviewed and accepted it (or tells you to). Write your progress, findings and results under the "## Progress" heading at the end of this file (add to what's there, don't remove it); write steps as "- [ ]" / "- [x]" checkboxes (the card counts them). When you finish, end the Progress with a short "### Result" block: 1-3 lines on what was done and a link to the result (a URL, or a file as [name](<C:/path/to/file>)); the board's Review card shows that block. Don't change the task's description between this comment and that heading. Keep the header lines as they are. Noticed a separate problem that isn't part of this task? Don't lose it: add it as a new task file in this folder (header: title, project, column: todo, created; a new id at the end of its file name) and mention it in your Progress. -->

While investigating the Windows and Hub version constraints for [OL-12004](https://corsairrnd.atlassian.net/browse/OL-12004), I found a separate issue in [ConstraintsChecker.cpp](https://gitlab.com/corsair-gaming/software/olympus/hub/-/blob/6a258c970ff1a5a71ac391a87d7cc46834df6e4e/Hub/src/lib/appmanager/ConstraintsChecker.cpp#L158-172). The CpuArch branch builds an incompatible result when the architecture is unknown or does not match, then discards it and returns Satisfied. The same code is present on master. Verify with matching and mismatched cpu-arch rules and check how the result affects installation eligibility. The four application manifests in OL-12004 use only Windows and Hub version checks.

## Progress
