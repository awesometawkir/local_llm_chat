$ErrorActionPreference = "Stop"

$TargetFile = "d:\project\ollama\run_silent.vbs"
$ShortcutFile = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup\OllamaChat.lnk"
$WScriptShell = New-Object -ComObject WScript.Shell
$Shortcut = $WScriptShell.CreateShortcut($ShortcutFile)
$Shortcut.TargetPath = $TargetFile
$Shortcut.WorkingDirectory = "d:\project\ollama"
$Shortcut.Description = "Start Ollama Chat Server"
$Shortcut.Save()

Write-Host "Shortcut created successfully at: $ShortcutFile"
