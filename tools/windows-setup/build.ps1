# Build with PowerShell 7, Go 1.27.3, and the unmodified NSIS 3.13 ZIP.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][string]$DesktopZip,
  [Parameter(Mandatory)][ValidatePattern('^[a-fA-F0-9]{64}$')][string]$DesktopSHA256,
  [Parameter(Mandatory)][string]$NSISZip,
  [Parameter(Mandatory)][string]$OutputDirectory
)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
if (!$IsWindows -or ![Environment]::Is64BitProcess) { throw 'Use 64-bit PowerShell on Windows.' }
$source = (Resolve-Path -LiteralPath "$PSScriptRoot\..\..").ProviderPath
$desktop = (Resolve-Path -LiteralPath $DesktopZip).ProviderPath
$compiler = (Resolve-Path -LiteralPath $NSISZip).ProviderPath
$out = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputDirectory)
$expected = 'ba63dffc4410ee89193e1cb5a41989991bd77c61068da17e3156d136b7b0b3d8'
$zipName = 'OpenDraw-2.0.0-windows-x64.zip'
if ((Split-Path $desktop -Leaf) -cne $zipName) { throw 'Use the original desktop ZIP.' }
if ((Get-FileHash -LiteralPath $desktop -Algorithm SHA256).Hash -ne $DesktopSHA256) { throw 'Unexpected desktop archive.' }
if ((Get-FileHash -LiteralPath $compiler -Algorithm SHA256).Hash -ne $expected) { throw 'Unexpected NSIS archive.' }
if (Test-Path -LiteralPath $out) { throw 'Use a new build directory.' }
$null = New-Item -ItemType Directory -Path $out
$dist = Join-Path $out $zipName
Copy-Item -LiteralPath $desktop -Destination $dist
if ((Get-FileHash -LiteralPath $dist).Hash -ne $DesktopSHA256) { throw 'Staging mismatch.' }
$zf=[IO.Compression.ZipFile]::OpenRead($dist)
try {
  $entries = foreach($f in $zf.Entries) {
    if (!$f.FullName.StartsWith('OpenDraw-2.0.0/',[StringComparison]::Ordinal)) {throw 'Unexpected archive root.'}
    $name=$f.FullName.Substring('OpenDraw-2.0.0/'.Length)
    if ($name -cnotmatch '^[0-9A-Za-z._/-]+$' -or $name -match '(^|/)\.|^/|/$|//|^(runtime|mcp|OpenDraw-3D|OpenDraw-xTB)/' -or $f.Length -gt 300MB) { throw 'Invalid desktop path.' }
    $stream=$f.Open()
    try { $h=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($stream)).ToLowerInvariant() } finally { $stream.Dispose() }
    [ordered]@{name=$name;size=$f.Length;sha256=$h}
  }
} finally { $zf.Dispose() }
$names=@($entries|ForEach-Object { $_.name })
if ($names -cnotcontains 'LICENSE' -or $entries.Count -gt 2048 -or $entries.Count -lt 3) {throw 'Missing desktop inventory.'}
if ($names.Count -ne @($names|Sort-Object -Unique).Count -or $names -cnotcontains 'OpenDraw.exe' -or $names -cnotcontains 'OpenDraw-Manual.html') {throw 'Invalid desktop inventory.'}
$data = [ordered]@{zip=$DesktopSHA256.ToLowerInvariant();entries=@($entries)}
$manifest = Join-Path $out 'files.json'
[IO.File]::WriteAllText($manifest,($data|ConvertTo-Json -Depth 5 -Compress),[Text.UTF8Encoding]::new($false))
$hash=(Get-FileHash -LiteralPath $manifest).Hash.ToLowerInvariant()
[IO.Compression.ZipFile]::ExtractToDirectory($compiler,$out)
$make=Join-Path $out 'nsis-3.13\Bin\makensis.exe'
if ((& $make /VERSION) -cne 'v3.13') { throw 'NSIS 3.13 required.' }
if ((& go version) -cne 'go version go1.27.3 windows/amd64') {throw 'Go 1.27.3 required.'}
Push-Location -LiteralPath $source
try {
  & go build -trimpath -buildvcs=false -ldflags "-H windowsgui -s -w -X main.listHash=$hash" -o "$out\engine.exe" ./tools/windows-setup
  if ($LASTEXITCODE) { throw 'Installer engine build failed.' }
} finally { Pop-Location }
# ICO directory with the original PNGs. No asset from the machine is included.
$sizes=16,20,24,32,40,48,64,128,256
$w=[IO.BinaryWriter]::new([IO.File]::Create("$out\app.ico"))
try {
  $w.Write([uint16]0); $w.Write([uint16]1); $w.Write([uint16]$sizes.Count)
  $offset=6+16*$sizes.Count
  foreach ($size in $sizes) {
    $n=[byte]($size % 256)
    $w.Write($n);$w.Write($n);$w.Write([uint16]0);$w.Write([uint16]1);$w.Write([uint16]32)
    $bytes=(Get-Item -LiteralPath "$source\build\icon\icon_$size.png").Length
    $w.Write([uint32]$bytes);$w.Write([uint32]$offset)
    $offset+=$bytes
  }
  foreach ($size in $sizes) { $w.Write([IO.File]::ReadAllBytes("$source\build\icon\icon_$size.png")) }
} finally { $w.Dispose() }
foreach($f in @('setup.nsi','languages.nsh')) {
  $s=[IO.File]::ReadAllText("$PSScriptRoot\$f")
  [IO.File]::WriteAllText("$out\$f",$s.Replace("`r`n","`n"),[Text.UTF8Encoding]::new($true))
}
# Budget both the extracted program and transient payload on the user drive.
$kb = [int][Math]::Ceiling((($entries | ForEach-Object { $_.size } | Measure-Object -Sum).Sum + (Get-Item -LiteralPath $dist).Length + 10MB) / 1KB)
& $make /WX /V2 "/DRequiredKiB=$kb" "$out\setup.nsi"
if ($LASTEXITCODE) {throw 'NSIS failed.'}
$setup=Join-Path $out 'OpenDraw-2.0.0-windows-x64-setup.exe'
if (!(Test-Path -LiteralPath $setup -PathType Leaf)) {throw 'Installer was not created.'}
Get-FileHash -Algorithm SHA256 -LiteralPath $setup
