---
title: Check why Hub accepts a mismatched cpu-arch constraint
project: Corsair_sources
column: todo
created: 1798040548294
---

While investigating the Windows and Hub version constraints for [OL-12004](https://corsairrnd.atlassian.net/browse/OL-12004), I found a separate issue in [ConstraintsChecker.cpp](https://gitlab.com/corsair-gaming/software/olympus/hub/-/blob/6a258c970ff1a5a71ac391a87d7cc46834df6e4e/Hub/src/lib/appmanager/ConstraintsChecker.cpp#L158-172). The CpuArch branch builds an incompatible result when the architecture is unknown or does not match, then discards it and returns Satisfied. The same code is present on master. Verify with matching and mismatched cpu-arch rules and check how the result affects installation eligibility. The four application manifests in OL-12004 use only Windows and Hub version checks.

## Progress