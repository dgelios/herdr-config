# Sync Herdr settings with GitHub: save local changes, take the other computer's, push.
# Run: & "$HOME\.config\herdr-app\sync.ps1"
$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false
Set-Location "$HOME\.config\herdr-app"

git add -A
git diff --cached --quiet
if ($LASTEXITCODE -ne 0) {
    git commit -q -m "Sync from $env:COMPUTERNAME"
    if ($LASTEXITCODE -ne 0) { throw "commit failed" }
}
git pull --rebase -q
while ($LASTEXITCODE -ne 0) {
    $conflicts = @(git diff --name-only --diff-filter=U)
    if ($conflicts.Count -eq 1 -and $conflicts[0] -eq "AGENTS.md") {
        # Herdr rewrites AGENTS.md for its own version: keep this computer's copy
        git checkout --theirs -- AGENTS.md
        git add AGENTS.md
        $env:GIT_EDITOR = "true"
        git rebase --continue
    } else {
        git rebase --abort 2>$null
        throw "pull failed: both computers changed the same file ($($conflicts -join ', ')). Ask an agent to resolve it."
    }
}
git push -q
if ($LASTEXITCODE -ne 0) { throw "push failed" }
Write-Host "Herdr settings synced."
