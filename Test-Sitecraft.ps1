$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$taskPath = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$runtimePath = Join-Path $taskPath 'work'
$phpPath = Join-Path $runtimePath 'php/php.exe'
if (!(Test-Path -LiteralPath $phpPath)) { $phpPath = (Get-Command php -ErrorAction Stop).Source }
$nodeFolder = Get-ChildItem -LiteralPath (Join-Path $runtimePath 'node') -Directory -ErrorAction SilentlyContinue | Where-Object Name -Like 'node-*-win-x64' | Select-Object -First 1
$env:PATH = (Split-Path $phpPath -Parent) + ';' + $env:PATH
if ($nodeFolder) { $env:PATH = $nodeFolder.FullName + ';' + $env:PATH }
Write-Host 'Checking TypeScript...'
& npm.cmd run types:check
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host 'Building frontend...'
& npm.cmd run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Write-Host 'Running tests against the dedicated sitecraft_test MySQL database...'
& $phpPath vendor/phpunit/phpunit/phpunit --testdox
exit $LASTEXITCODE
