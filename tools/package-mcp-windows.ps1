param(
    [Parameter(Mandatory)][string]$Executable,
    [string]$RuntimeDirectory,
    [Parameter(Mandatory)][string]$OutputZip,
    [switch]$DesktopOnly
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = (Resolve-Path -LiteralPath $Executable).Path
$destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputZip)
if (Test-Path -LiteralPath $destination) { throw 'The output ZIP already exists.' }
$expectedVersion = (Get-Content -Raw -LiteralPath (Join-Path $root 'package.json') | ConvertFrom-Json).version
$fileVersion = [Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
if ("$($fileVersion.FileMajorPart).$($fileVersion.FileMinorPart).$($fileVersion.FileBuildPart)" -ne $expectedVersion) {
    throw "The executable version does not match package.json ($expectedVersion)."
}
[void][IO.Directory]::CreateDirectory((Split-Path -Parent $destination))
$runtimeFiles = @{
    'node.exe' = '1a86b01b32f129527aaf4226c334a8f75a0d318fd021c9f05112f3b8bac08c25'
    'LICENSE-node.txt' = '64baf6633cdbe45fcb8c0cabcb9c278b325b1ff1f828b51481d4e4e2b4c8c7c6'
}
$entries = @{ 'OpenDraw.exe' = $exe }
if (!$DesktopOnly) {
  if (!$RuntimeDirectory) { throw 'Provide RuntimeDirectory for the MCP edition.' }
  $runtime = (Resolve-Path -LiteralPath $RuntimeDirectory).Path
  foreach ($name in $runtimeFiles.Keys) {
    $source = Join-Path $runtime $name
    if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $runtimeFiles[$name]) {
        throw "Unexpected Node.js distribution file: $name"
    }
    $entries["runtime/$name"] = $source
  }
  $modules = & (Join-Path $runtime 'node.exe') (Join-Path $PSScriptRoot 'mcp-package-files.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'Cannot resolve the MCP module inventory.' }
  foreach ($name in @($modules) + @('docs/MCP.md','frontend/dist/js/package.json',
           'frontend/dist/lib/RDKit_minimal.js','frontend/dist/lib/RDKit_minimal.wasm')) {
    $entries[$name] = Join-Path $root $name
  }
}
foreach ($name in @('LICENSE','THIRD_PARTY_LICENSES.txt','third_party/inchi/InChI-1.06-source.zip','QUICKSTART.md',
        'docs/naming-143.md','docs/naming-142.md','docs/materials-r19.md','docs/coordination-rule19.md','docs/nucleosides-r19.md','docs/naming-guide.md','docs/figure-text.md')) {
    $entries[$name] = Join-Path $root $name
}
foreach ($name in @('structure-and-naming.chemdoc','rule-17.chemdoc','rule-19.chemdoc','rule-20.chemdoc','rule-20-biochemical.chemdoc',
         'figure-text.chemdoc','aspirin.chemdoc')) {
    $entries[$name] = Join-Path $root "examples/$name"
}
$folder = "OpenDraw-$expectedVersion"
if (!$DesktopOnly) { $folder += '-mcp' }
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$temporary = Join-Path (Split-Path -Parent $destination) ([Guid]::NewGuid().ToString('N') + '.zip')
$manual = "$temporary.html"
try {
    $node = if ($DesktopOnly) { 'node' } else { Join-Path $runtime 'node.exe' }
    & $node (Join-Path $PSScriptRoot 'build-manual.mjs') $manual
    if ($LASTEXITCODE -ne 0) { throw 'Could not build the offline manual.' }
    $entries['OpenDraw-Manual.html'] = $manual
    $archive = [IO.Compression.ZipFile]::Open($temporary, [IO.Compression.ZipArchiveMode]::Create)
    try {
        $names = [string[]]$entries.Keys
        [Array]::Sort($names, [StringComparer]::Ordinal)
        foreach ($name in $names) {
            $entry = $archive.CreateEntry("$folder/$name", [IO.Compression.CompressionLevel]::Optimal)
            $entry.LastWriteTime = [DateTimeOffset]::new(2000,1,1,0,0,0,[TimeSpan]::Zero)
            $inputFile = [IO.File]::OpenRead($entries[$name])
            try {
                $output = $entry.Open()
                try { $inputFile.CopyTo($output) } finally { $output.Dispose() }
            } finally { $inputFile.Dispose() }
        }
    } finally { $archive.Dispose() }
    [IO.File]::Move($temporary, $destination)
} finally {
    if ([IO.File]::Exists($manual)) { [IO.File]::Delete($manual) }
    if ([IO.File]::Exists($temporary)) { [IO.File]::Delete($temporary) }
}
