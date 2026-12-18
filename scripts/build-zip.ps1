# Builds the Chrome Web Store package: dist/hold-my-request-<version>.zip
# Only runtime files go in. Entry names use forward slashes, which the store requires.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem

$root = Split-Path -Parent $PSScriptRoot
$manifest = Get-Content (Join-Path $root 'manifest.json') -Raw | ConvertFrom-Json
$include = @(
  'manifest.json', 'background.js', 'bridge.js', 'interceptor.js',
  'i18n.js', 'popup.html', 'popup.css', 'popup.js', 'icons', '_locales'
)

$dist = Join-Path $root 'dist'
New-Item -ItemType Directory -Force $dist | Out-Null
$zipPath = Join-Path $dist ("hold-my-request-{0}.zip" -f $manifest.version)
if (Test-Path $zipPath) { Remove-Item $zipPath -Force }

$zip = [System.IO.Compression.ZipFile]::Open($zipPath, 'Create')
try {
  foreach ($item in $include) {
    $full = Join-Path $root $item
    if (-not (Test-Path $full)) { throw "Missing $item" }
    $files = if ((Get-Item $full).PSIsContainer) { Get-ChildItem $full -Recurse -File } else { Get-Item $full }
    foreach ($f in $files) {
      $entry = $f.FullName.Substring($root.Length + 1).Replace('\', '/')
      [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $entry, 'Optimal') | Out-Null
      Write-Host "  $entry"
    }
  }
} finally {
  $zip.Dispose()
}
Write-Host "Built $zipPath"
