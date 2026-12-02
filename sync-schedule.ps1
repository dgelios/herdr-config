# Make sync.ps1 run by itself, hidden: at logon and every 15 minutes.
# Run once per computer:  & "$HOME\.config\herdr-app\sync-schedule.ps1"
# Remove:  Unregister-ScheduledTask -TaskName "Herdr settings sync" -Confirm:$false
$ErrorActionPreference = "Stop"
$script = "$HOME\.config\herdr-app\sync.ps1"
$pwsh = (Get-Command pwsh).Source

# conhost --headless starts PowerShell without a window popping up
$action = New-ScheduledTaskAction -Execute "conhost.exe" `
    -Argument "--headless `"$pwsh`" -NoProfile -NonInteractive -ExecutionPolicy Bypass -File `"$script`" -Quiet"
$triggers = @(
    (New-ScheduledTaskTrigger -AtLogOn -User "$env:USERDOMAIN\$env:USERNAME"),
    (New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 15))
)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
    -MultipleInstances IgnoreNew -ExecutionTimeLimit (New-TimeSpan -Minutes 5)

Register-ScheduledTask -TaskName "Herdr settings sync" -Action $action -Trigger $triggers -Settings $settings `
    -Description "Syncs ~/.config/herdr-app with the private GitHub repo (sync.ps1)" -Force | Out-Null
Write-Host "Herdr settings will sync by themselves every 15 minutes."
