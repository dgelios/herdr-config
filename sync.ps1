# Sync Herdr settings with GitHub: save local changes, take the other computer's, push.
# Run by hand:  & "$HOME\.config\herdr-app\sync.ps1"
# Runs by itself at logon and every 3 hours (see sync-schedule.ps1). Log: sync.log (not synced).
param([switch]$Quiet)
$ErrorActionPreference = "Stop"
$PSNativeCommandUseErrorActionPreference = $false
$dir = "$HOME\.config\herdr-app"
$log = "$dir\sync.log"
Set-Location $dir

function Write-Log($text) {
    $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $text"
    $old = if (Test-Path $log) { @(Get-Content $log -Tail 199) } else { @() }
    Set-Content $log (@($old) + $line) -Encoding utf8
    if (-not $Quiet) { Write-Host $text }
}

function Show-Alert($text) {
    # A Windows notification, so a failure in the background isn't missed
    try {
        Add-Type -AssemblyName System.Windows.Forms, System.Drawing
        $n = New-Object System.Windows.Forms.NotifyIcon
        $n.Icon = [System.Drawing.SystemIcons]::Warning
        $n.Visible = $true
        $n.ShowBalloonTip(10000, "Herdr settings sync failed", $text, "Warning")
        Start-Sleep -Seconds 10
        $n.Dispose()
    } catch {}
}

try {
    git add -A
    git diff --cached --quiet
    $committed = $false
    if ($LASTEXITCODE -ne 0) {
        git commit -q -m "Sync from $env:COMPUTERNAME"
        if ($LASTEXITCODE -ne 0) { throw "commit failed" }
        $committed = $true
    }

    $before = git rev-parse HEAD
    git pull --rebase --autostash -q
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
            if ($conflicts.Count -gt 0) {
                throw "both computers changed the same file ($($conflicts -join ', ')). Ask an agent to resolve it."
            }
            throw "pull failed (no internet?)"
        }
    }
    $pulled = (git rev-parse HEAD) -ne $before

    git push -q
    if ($LASTEXITCODE -ne 0) { throw "push failed (no internet?)" }

    if ($committed -or $pulled) {
        Write-Log "synced$(if ($committed) { ': sent local changes' })$(if ($pulled) { '; got changes from GitHub' })"
    } elseif (-not $Quiet) {
        Write-Host "Nothing to sync."
    }
} catch {
    Write-Log "FAILED: $($_.Exception.Message)"
    if ($Quiet) { Show-Alert $_.Exception.Message } else { throw }
}
