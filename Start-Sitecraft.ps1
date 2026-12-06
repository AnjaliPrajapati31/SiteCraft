param([switch]$Stop)
$ErrorActionPreference = 'Stop'
$projectPath = $PSScriptRoot
$taskPath = Split-Path (Split-Path $projectPath -Parent) -Parent
$runtimePath = Join-Path $taskPath 'work'
$runPath = Join-Path $projectPath 'storage/app/local-launcher'
$statePath = Join-Path $runPath 'processes.json'
New-Item -ItemType Directory -Path $runPath -Force | Out-Null

function Test-LocalPort([int]$Port) {
    $client = [System.Net.Sockets.TcpClient]::new()
    try { $client.Connect('127.0.0.1', $Port); return $true } catch { return $false } finally { $client.Dispose() }
}
function Get-OwnedProcess($Record) {
    $process = Get-Process -Id $Record.id -ErrorAction SilentlyContinue
    if ($process -and $process.Path -eq $Record.path -and $process.StartTime.ToUniversalTime().ToString('o') -eq $Record.started) { return $process }
    return $null
}
$records = @()
if (Test-Path -LiteralPath $statePath) { $records = @(Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json | Where-Object { $_.kind -in @('web', 'queue') }) }
if ($Stop) {
    foreach ($record in $records) {
        $process = Get-OwnedProcess $record
        if (!$process) { continue }
        Stop-Process -Id $process.Id
    }
    Set-Content -LiteralPath $statePath -Value '[]'
    Write-Host 'Stopped the Sitecraft processes owned by this launcher.'
    exit
}

$phpPath = Join-Path $runtimePath 'php/php.exe'
if (!(Test-Path -LiteralPath $phpPath)) {
    $phpCommand = Get-Command php -ErrorAction SilentlyContinue
    if (!$phpCommand) { throw 'PHP 8.4+ is required. Follow README.md to install the project on this computer.' }
    $phpPath = $phpCommand.Source
}
foreach ($requiredFile in @('.env', 'vendor/autoload.php', 'public/build/manifest.json')) {
    if (!(Test-Path -LiteralPath (Join-Path $projectPath $requiredFile))) { throw "Missing $requiredFile. Complete the README setup instructions first." }
}
if (Test-Path -LiteralPath (Join-Path $projectPath 'public/hot')) { throw 'A Vite hot file is present. Stop the development server and remove public/hot before using this production-assets launcher.' }

function Start-Owned([string]$Kind, [string]$Executable, [string[]]$Arguments) {
    $process = Start-Process -FilePath $Executable -ArgumentList $Arguments -WorkingDirectory $projectPath -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runPath "$Kind.log") -RedirectStandardError (Join-Path $runPath "$Kind-error.log")
    Start-Sleep -Milliseconds 400
    if ($process.HasExited) { throw "$Kind could not start. Check storage/app/local-launcher/$Kind-error.log." }
    return @{ kind=$Kind; id=$process.Id; path=$process.Path; started=$process.StartTime.ToUniversalTime().ToString('o') }
}

$records = @($records | Where-Object { Get-OwnedProcess $_ })
try {
    if (!($records | Where-Object kind -eq 'web')) {
        if (Test-LocalPort 8000) { throw 'Port 8000 is already in use. Stop the existing development server before using this launcher.' }
        $records += Start-Owned 'web' $phpPath @('-S', '127.0.0.1:8000', '-t', 'public', 'scripts/server.php')
    }
    if (!($records | Where-Object kind -eq 'queue')) { $records += Start-Owned 'queue' $phpPath @('artisan', 'queue:work', '--sleep=2', '--tries=1', '--timeout=180') }
} finally { ConvertTo-Json -InputObject @($records) -Depth 4 | Set-Content -LiteralPath $statePath }
Write-Host 'Sitecraft is running at http://127.0.0.1:8000'
Write-Host 'Stop with: .\Start-Sitecraft.ps1 -Stop'
