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
if ($LASTEXITCODE -ne 0) { throw "pull failed: both computers changed the same file. Ask an agent to resolve it." }
git push -q
if ($LASTEXITCODE -ne 0) { throw "push failed" }
Write-Host "Herdr settings synced."
