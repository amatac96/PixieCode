<#
.SYNOPSIS
  Removes every trace of Pixie Code from this Windows user, as if it had never been installed.

.DESCRIPTION
  Lists what it finds first and deletes only after you type the confirmation word.
  It only touches Pixie Code's own folders, shortcuts and registry entries (exact names):
  Visual Studio Code, its extensions, Claude Code, your SSH keys and your projects are not touched.

  Run it in PowerShell:
    powershell -ExecutionPolicy Bypass -File clean-windows.ps1
    powershell -ExecutionPolicy Bypass -File clean-windows.ps1 -ListOnly   (only show what it finds)
  Run it as administrator to also remove a "for all users" (system) install.

  Elimina todo rastro de Pixie Code de este usuario de Windows. Primero muestra lo que
  encontró y solo borra cuando escribes la palabra de confirmación.
#>

param(
	# Only show what would be deleted
	[switch] $ListOnly,
	# Also delete portable copies on the Desktop ("Pixie Code" folder with Pixie Code.exe inside)
	[switch] $IncludeDesktopPortable
)

$ErrorActionPreference = 'Continue'
$es = (Get-UICulture).Name -like 'es*'
function Say([string] $en, [string] $spanish) { if ($es) { $spanish } else { $en } }

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

# {{{ what Pixie Code leaves behind

$userInstall = Join-Path $env:LOCALAPPDATA 'Programs\Pixie Code'
$systemInstalls = @((Join-Path $env:ProgramFiles 'Pixie Code'))
if (${env:ProgramFiles(x86)}) { $systemInstalls += (Join-Path ${env:ProgramFiles(x86)} 'Pixie Code') }

$folders = @(
	$userInstall
	(Join-Path $env:APPDATA 'Pixie Code')                 # settings, caches, Pixie AI keys
	(Join-Path $env:USERPROFILE '.pixiecode')             # extensions
	(Join-Path $env:LOCALAPPDATA 'pixiecode-updater')     # downloaded updates
	(Join-Path $env:TEMP 'pixie-servers')                 # remote files opened from Servers
	(Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Pixie Code')
)
if ($isAdmin) {
	$folders += $systemInstalls
	$folders += (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\Pixie Code')
}
if ($IncludeDesktopPortable) {
	$portable = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Pixie Code'
	if (Test-Path (Join-Path $portable 'Pixie Code.exe')) { $folders += $portable }
}

$files = @(
	(Join-Path ([Environment]::GetFolderPath('Desktop')) 'Pixie Code.lnk')
	(Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs\Pixie Code.lnk')
	(Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\Pixie Code.lnk')
	(Join-Path $env:APPDATA 'Microsoft\Internet Explorer\Quick Launch\User Pinned\TaskBar\Pixie Code.lnk')
)
if ($isAdmin) {
	$files += (Join-Path $env:PUBLIC 'Desktop\Pixie Code.lnk')
	$files += (Join-Path $env:ProgramData 'Microsoft\Windows\Start Menu\Programs\Pixie Code.lnk')
}

# Registry: uninstall entries (product ids from pixie/product.json), the context menu,
# "Open with", file types, the pixiecode:// links and App Paths
$classes = 'HKCU:\Software\Classes'
$keys = @(
	'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{601B9917-57A7-4349-8D9A-B58BCF96DD4B}_is1'
	'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{EDAA27EE-D548-4DDE-A617-564D997067D5}_is1'
	'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{C848E8B3-51E8-4D0D-9953-7FDC7CAC5391}_is1'
	'HKCU:\Software\Microsoft\Windows\CurrentVersion\App Paths\pixiecode.exe'
	"$classes\*\shell\PixieCode"
	"$classes\Directory\shell\PixieCode"
	"$classes\Directory\Background\shell\PixieCode"
	"$classes\Drive\shell\PixieCode"
	"$classes\Applications\Pixie Code.exe"
	"$classes\PixieCodeSourceFile"
	"$classes\PixieCodeContextMenu"
	"$classes\pixiecode"
)
if ($isAdmin) {
	$keys += @(
		'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{C7F558FF-58A1-49E1-9BF8-FA0591FD7D66}_is1'
		'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{E7C822B7-843D-4775-BA45-4C42A1E12C70}_is1'
		'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\{79361508-B89E-4613-BEFB-D256E9FDEA77}_is1'
		'HKLM:\Software\Microsoft\Windows\CurrentVersion\App Paths\pixiecode.exe'
		'HKLM:\Software\Classes\*\shell\PixieCode'
		'HKLM:\Software\Classes\Directory\shell\PixieCode'
		'HKLM:\Software\Classes\Directory\Background\shell\PixieCode'
		'HKLM:\Software\Classes\Drive\shell\PixieCode'
		'HKLM:\Software\Classes\Applications\Pixie Code.exe'
		'HKLM:\Software\Classes\PixieCodeSourceFile'
		'HKLM:\Software\Classes\PixieCodeContextMenu'
	)
}
# One file type per extension: PixieCode.js, PixieCode.py...
$typeKeys = @(Get-ChildItem $classes -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -like 'PixieCode.*' } | ForEach-Object { "$classes\$($_.PSChildName)" })

# "Open with" entries (values named PixieCode.<ext> under .<ext>\OpenWithProgids)
$openWith = @(Get-ChildItem $classes -ErrorAction SilentlyContinue | Where-Object { $_.PSChildName -like '.*' } | ForEach-Object {
	$key = "$classes\$($_.PSChildName)\OpenWithProgids"
	$item = Get-Item $key -ErrorAction SilentlyContinue
	if ($item) {
		foreach ($name in $item.GetValueNames()) {
			if ($name -like 'PixieCode*') { [pscustomobject]@{ Key = $key; Name = $name } }
		}
	}
})

# PATH entries that point to Pixie Code's bin folder
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
$pathEntries = @(($userPath -split ';') | Where-Object { $_ -like '*\Pixie Code\bin*' })

# }}}

# {{{ show what was found

$foundFolders = @($folders | Where-Object { Test-Path $_ })
$foundFiles = @($files | Where-Object { Test-Path $_ })
$foundKeys = @(($keys + $typeKeys) | Where-Object { Test-Path -LiteralPath $_ })
$processes = @(Get-Process -Name 'Pixie Code' -ErrorAction SilentlyContinue)

Write-Host ''
Write-Host (Say 'Pixie Code cleanup' 'Limpieza de Pixie Code') -ForegroundColor Magenta
Write-Host ''
if (-not $isAdmin) {
	Write-Host (Say 'Not running as administrator: a "for all users" install, if any, is left alone.' 'No se ejecuta como administrador: si hay una instalación "para todos los usuarios", no se toca.') -ForegroundColor DarkGray
}

$total = $foundFolders.Count + $foundFiles.Count + $foundKeys.Count + $openWith.Count + $pathEntries.Count
if ($total -eq 0 -and $processes.Count -eq 0) {
	Write-Host (Say 'Nothing found: this computer is already clean.' 'No se encontró nada: esta computadora ya está limpia.') -ForegroundColor Green
	exit 0
}

if ($processes.Count) { Write-Host (Say "Pixie Code is open: it will be closed." "Pixie Code está abierto: se va a cerrar.") -ForegroundColor Yellow }
if ($foundFolders.Count) { Write-Host (Say 'Folders:' 'Carpetas:'); $foundFolders | ForEach-Object { Write-Host "  $_" } }
if ($foundFiles.Count) { Write-Host (Say 'Shortcuts:' 'Accesos directos:'); $foundFiles | ForEach-Object { Write-Host "  $_" } }
if ($foundKeys.Count) { Write-Host (Say "Registry keys: $($foundKeys.Count)" "Claves del registro: $($foundKeys.Count)") }
if ($openWith.Count) { Write-Host (Say "'Open with' entries: $($openWith.Count)" "Entradas de 'Abrir con': $($openWith.Count)") }
if ($pathEntries.Count) { Write-Host (Say 'PATH:' 'PATH:'); $pathEntries | ForEach-Object { Write-Host "  $_" } }
Write-Host ''
Write-Host (Say 'Visual Studio Code, its extensions, Claude Code, your SSH keys and your projects are NOT touched.' 'Visual Studio Code, sus extensiones, Claude Code, tus llaves SSH y tus proyectos NO se tocan.') -ForegroundColor DarkGray
Write-Host ''

if ($ListOnly) {
	Write-Host (Say 'List only: nothing was deleted.' 'Solo lista: no se borró nada.')
	exit 0
}

$word = Say 'YES' 'SI'
$answer = Read-Host (Say "Type $word to delete all of this" "Escribe $word para borrar todo esto")
if ($answer.Trim().ToUpper() -ne $word) {
	Write-Host (Say 'Cancelled. Nothing was deleted.' 'Cancelado. No se borró nada.')
	exit 1
}

# }}}

# {{{ delete

foreach ($process in $processes) {
	$null = $process.CloseMainWindow()
}
Start-Sleep -Seconds 3
Get-Process -Name 'Pixie Code' -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Get-Process -Name 'inno_updater' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*\Pixie Code\*' } | Stop-Process -Force -ErrorAction SilentlyContinue

# Let the official uninstaller go first (it also unregisters what it registered)
$installs = @($userInstall)
if ($isAdmin) { $installs += $systemInstalls }
foreach ($install in $installs) {
	$uninstaller = Get-ChildItem $install -Filter 'unins*.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
	if ($uninstaller) {
		Write-Host (Say "Running the uninstaller in $install..." "Ejecutando el desinstalador en $install...")
		Start-Process $uninstaller.FullName -ArgumentList '/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART' -Wait
	}
}

$failed = @()
foreach ($folder in $foundFolders) {
	if (Test-Path $folder) {
		Remove-Item -LiteralPath $folder -Recurse -Force -ErrorAction SilentlyContinue
		if (Test-Path $folder) { $failed += $folder }
	}
}
foreach ($file in $foundFiles) {
	Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue
	if (Test-Path $file) { $failed += $file }
}
foreach ($key in $foundKeys) {
	if (Test-Path -LiteralPath $key) {
		Remove-Item -LiteralPath $key -Recurse -Force -ErrorAction SilentlyContinue
		if (Test-Path -LiteralPath $key) { $failed += $key }
	}
}
foreach ($entry in $openWith) {
	Remove-ItemProperty -LiteralPath $entry.Key -Name $entry.Name -Force -ErrorAction SilentlyContinue
}
if ($pathEntries.Count) {
	$newPath = (($userPath -split ';') | Where-Object { $_ -and $_ -notlike '*\Pixie Code\bin*' }) -join ';'
	[Environment]::SetEnvironmentVariable('Path', $newPath, 'User')
}

Write-Host ''
if ($failed.Count) {
	Write-Host (Say 'Could not delete (in use, or blocked by an antivirus). Restart Windows and run this again:' 'No se pudo borrar (en uso o bloqueado por un antivirus). Reinicia Windows y vuelve a ejecutar esto:') -ForegroundColor Yellow
	$failed | ForEach-Object { Write-Host "  $_" }
	exit 2
}
Write-Host (Say 'Done: Pixie Code is completely gone from this user.' 'Listo: Pixie Code se eliminó por completo de este usuario.') -ForegroundColor Green
Write-Host (Say 'If an antivirus quarantined Pixie Code.exe, you can delete it from its quarantine as well.' 'Si algún antivirus puso Pixie Code.exe en cuarentena, también puedes borrarlo de ahí.') -ForegroundColor DarkGray

# }}}
