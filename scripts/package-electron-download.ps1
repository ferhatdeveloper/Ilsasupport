# Portable EXE derler, ZIP ve SHA256 oluşturur, site indirme klasörlerine kopyalar.
param(
  [string]$ProjectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path,
  [string]$Version = '1.0.9'
)

$ErrorActionPreference = 'Stop'
$node = @(
  'C:\Program Files\nodejs\node.exe',
  "$env:LOCALAPPDATA\Programs\cursor\resources\app\resources\helpers\node.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $node) {
  $bundled = Join-Path $ProjectRoot 'tools\node-build\node-v20.18.1-win-x64\node.exe'
  if (Test-Path $bundled) { $node = $bundled }
}
if (-not $node) { throw 'node.exe bulunamadi' }

$electronDir = Join-Path $ProjectRoot 'electron-client'
$outDir = Join-Path $electronDir "release-package-$Version"
$exeName = "ILSA-Support-$Version.exe"
$zipName = "ILSA-Support-$Version.zip"
$electronDist = Join-Path $ProjectRoot 'tools\electron-dist'
$electronExe = Join-Path $electronDist 'electron.exe'

function Write-Utf8NoBom([string]$Path, [string]$Content) {
  [System.IO.File]::WriteAllText($Path, $Content, [System.Text.UTF8Encoding]::new($false))
}

function Ensure-ElectronDist {
  if (Test-Path $electronExe) { return }
  Write-Host 'electron.exe yok — npm electron paketinden kopyalanacak...' -ForegroundColor Yellow
  Set-Location $electronDir
  if (-not (Test-Path (Join-Path $electronDir 'node_modules\electron'))) {
    & $node .\node_modules\npm\bin\npm-cli.js install --include=dev 2>$null
    if ($LASTEXITCODE -ne 0) {
      $npmCmd = Get-Command npm -ErrorAction SilentlyContinue
      if ($npmCmd) { & npm install --include=dev }
    }
  }
  $fromNpm = Join-Path $electronDir 'node_modules\electron\dist'
  if (-not (Test-Path (Join-Path $fromNpm 'electron.exe'))) {
    # electron postinstall indirsin
    & $node (Join-Path $electronDir 'node_modules\electron\install.js')
  }
  if (-not (Test-Path (Join-Path $fromNpm 'electron.exe'))) {
    throw "electron.exe bulunamadi: $fromNpm"
  }
  New-Item -ItemType Directory -Force -Path $electronDist | Out-Null
  Copy-Item -Path (Join-Path $fromNpm '*') -Destination $electronDist -Recurse -Force
  if (-not (Test-Path $electronExe)) { throw "electron.exe kopyalanamadi: $electronExe" }
  Write-Host "[OK] electron-dist hazir: $electronExe" -ForegroundColor Green
}

Set-Location $electronDir
if (-not (Test-Path (Join-Path $electronDir 'node_modules\electron-builder'))) {
  Write-Host 'npm install (electron-client)...' -ForegroundColor Cyan
  $npmCmd = Get-Command npm -ErrorAction SilentlyContinue
  if ($npmCmd) {
    & npm install --include=dev
  } else {
    throw 'npm bulunamadi; electron-builder kurulu degil'
  }
}

Ensure-ElectronDist

$ymlPath = Join-Path $electronDir 'electron-builder.yml'
if (Test-Path $ymlPath) {
  $yml = Get-Content $ymlPath -Raw -Encoding UTF8
  $yml = $yml -replace 'output:\s*release-package-[\d.]+', "output: release-package-$Version"
  Write-Utf8NoBom $ymlPath $yml
}

$pkgPath = Join-Path $electronDir 'package.json'
$pkgRaw = Get-Content $pkgPath -Raw -Encoding UTF8
$pkg = $pkgRaw | ConvertFrom-Json
$pkg.version = $Version
Write-Utf8NoBom $pkgPath ($pkg | ConvertTo-Json -Depth 20)

if (Test-Path $outDir) { Remove-Item $outDir -Recurse -Force }

Write-Host "electron-builder portable $Version..." -ForegroundColor Cyan
& $node .\node_modules\electron-builder\cli.js --win portable --x64 --config electron-builder.yml
if ($LASTEXITCODE -ne 0) { throw "electron-builder basarisiz: $LASTEXITCODE" }

$exePath = Join-Path $outDir $exeName
if (-not (Test-Path $exePath)) {
  $found = Get-ChildItem $outDir -Filter '*.exe' -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($found) {
    Rename-Item $found.FullName $exePath -Force
  }
}
if (-not (Test-Path $exePath)) { throw "Derleme basarisiz: $exePath" }

$zipPath = Join-Path $outDir $zipName
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }
Compress-Archive -Path $exePath -DestinationPath $zipPath -CompressionLevel Optimal

$hash = (Get-FileHash $exePath -Algorithm SHA256).Hash
$hashLine = "$hash  $exeName"
$hashFile = Join-Path $outDir "$exeName.sha256.txt"
Set-Content -Path $hashFile -Value $hashLine -Encoding ASCII

foreach ($dest in @(
  (Join-Path $ProjectRoot 'public\downloads'),
  (Join-Path $ProjectRoot 'build\downloads')
)) {
  New-Item -ItemType Directory -Force -Path $dest | Out-Null
  Copy-Item $exePath (Join-Path $dest $exeName) -Force
  Copy-Item $zipPath (Join-Path $dest $zipName) -Force
  Copy-Item $hashFile (Join-Path $dest "$exeName.sha256.txt") -Force
}

Write-Host "[OK] $exePath" -ForegroundColor Green
Write-Host "[OK] $zipPath" -ForegroundColor Green
Write-Host "SHA256: $hash"
