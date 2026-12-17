# MuzMesh OpenAgents for Windows.  Install: irm <raw>/main/install.ps1 | iex
# Uninstall: $env:MUZMESH_UNINSTALL=1; irm <raw>/main/install.ps1 | iex
$Pub = 'MCowBQYDK2VwAyEAytyTKMHKwivZ8p1OVeLdUXKK5QeLjS0FphwyLZHdLzE='
$ErrorActionPreference = 'Stop'
$Raw = 'https://raw.githubusercontent.com/usamasaleem/muzmesh-openagents'
$Feed = "$Raw/feed/ui/latest.json"
$Dir = "$env:USERPROFILE\.openagents\muzmesh"
$Task = 'MuzMeshOpenAgents'
$Node = @("$env:USERPROFILE\.openagents\nodejs\node.exe", "$env:USERPROFILE\.openagents\nodejs\bin\node.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Node) { Write-Host 'Install OpenAgents and open it once first, then run this again.'; return }
if ($env:MUZMESH_UNINSTALL) {
  if (Test-Path "$Dir\muzmesh-update.mjs") { & $Node "$Dir\muzmesh-update.mjs" --uninstall }
  Unregister-ScheduledTask -TaskName $Task -Confirm:$false -ErrorAction SilentlyContinue
  [Environment]::SetEnvironmentVariable('OPENAGENTS_WORKSPACE_BUNDLE_FEED', $null, 'User')
  [Environment]::SetEnvironmentVariable('OPENAGENTS_WORKSPACE_BUNDLE_PUBLIC_KEY', $null, 'User')
  Remove-Item -Recurse -Force $Dir, "$env:APPDATA\OpenAgents\workspace-bundles" -ErrorAction SilentlyContinue
  Remove-Item Env:MUZMESH_UNINSTALL
  Write-Host "Removed. Quit and reopen OpenAgents and you're back on the standard app."
  return
}
New-Item -ItemType Directory -Force $Dir | Out-Null
$Ref = if ($env:MUZMESH_REF) { $env:MUZMESH_REF } else { "$Raw/main" }
Invoke-WebRequest -UseBasicParsing "$Ref/scripts/muzmesh-update.mjs" -OutFile "$Dir\muzmesh-update.mjs"
& $Node "$Dir\muzmesh-update.mjs"
if ($LASTEXITCODE -ne 0) { throw 'update check failed' }
[Environment]::SetEnvironmentVariable('OPENAGENTS_WORKSPACE_BUNDLE_FEED', $Feed, 'User')
[Environment]::SetEnvironmentVariable('OPENAGENTS_WORKSPACE_BUNDLE_PUBLIC_KEY', $Pub, 'User')
$vbs = "$Dir\run.vbs"
Set-Content $vbs "CreateObject(""WScript.Shell"").Run """"""$Node"""" """"$Dir\muzmesh-update.mjs"""""", 0, False"
$action = New-ScheduledTaskAction -Execute 'wscript.exe' -Argument "`"$vbs`""
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date) -RepetitionInterval (New-TimeSpan -Minutes 30)
Register-ScheduledTask -TaskName $Task -Action $action -Trigger $trigger -Force | Out-Null
Write-Host 'Done. Quit OpenAgents completely (also from the icon near the clock) and open it again. New features appear within a minute.'
