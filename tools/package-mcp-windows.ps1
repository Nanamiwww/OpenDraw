param(
    [Parameter(Mandatory)][string]$Executable,
    [string]$RuntimeDirectory,
    [Parameter(Mandatory)][string]$OutputZip,
    [switch]$DesktopOnly,
    [string]$SigningTool,
    [string]$SigningKey
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = (Resolve-Path -LiteralPath $Executable).Path
$destination = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($OutputZip)
if (Test-Path -LiteralPath $destination) { throw 'The output ZIP already exists.' }
$expectedVersion = (Get-Content -Raw -LiteralPath (Join-Path $root 'package.json') | ConvertFrom-Json).version
$fileVersion = [Diagnostics.FileVersionInfo]::GetVersionInfo($exe)
$build = [regex]::Match((Get-Content -Raw -LiteralPath (Join-Path $root 'app.go')), '(?m)^const AppBuild = ([1-9][0-9]{0,4})\s*$')
# The product resource uses four components (2.0.0.0). Only the file
# version carries the independent build number (2.0.0.2301).
$product = "$($fileVersion.ProductMajorPart).$($fileVersion.ProductMinorPart).$($fileVersion.ProductBuildPart).$($fileVersion.ProductPrivatePart)"
if (!$build.Success -or [int]$build.Groups[1].Value -ne $fileVersion.FilePrivatePart -or
    $product -ne "$expectedVersion.0" -or $fileVersion.ProductVersion -notin @($expectedVersion, $product)) {
    throw "The Windows version resource does not match the application build."
}
if ("$($fileVersion.FileMajorPart).$($fileVersion.FileMinorPart).$($fileVersion.FileBuildPart)" -ne $expectedVersion) {
    throw "The executable version does not match package.json ($expectedVersion)."
}
[void][IO.Directory]::CreateDirectory((Split-Path -Parent $destination))
$runtimeFiles = @{
    'node.exe' = '1a86b01b32f129527aaf4226c334a8f75a0d318fd021c9f05112f3b8bac08c25'
    'LICENSE-node.txt' = '64baf6633cdbe45fcb8c0cabcb9c278b325b1ff1f828b51481d4e4e2b4c8c7c6'
}
$entries = @{ 'OpenDraw.exe' = $exe }
foreach ($n in @('1H.json.gz','13C.json.gz','19F.json.gz','31P.json.gz','reference.json.gz','solvents.json.gz',
    'environment-1H.json.gz','environment-13C.json.gz','spatial-1H.json.gz','spatial-13C.json.gz','DATABASE-LICENSE.txt')) {
    $entries["nmr/$n"] = Join-Path $root "frontend/dist/nmr/$n"
}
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
  foreach ($name in @($modules) + @('docs/MCP.md','python/opendraw.py','python/example.py','frontend/dist/js/package.json',
           'frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv','frontend/dist/lib/cie1931/CIE_xyz_1931_2deg.csv_metadata.json',
           'frontend/dist/lib/RDKit_minimal.js','frontend/dist/lib/RDKit_minimal.wasm','frontend/dist/models/aqueous.json.gz')) {
    $entries[$name] = Join-Path $root $name
  }
}
foreach ($name in @('LICENSE','THIRD_PARTY_LICENSES.txt','QUICKSTART.md',
        'docs/naming-144.md','docs/naming-144-r22.md','docs/precision.md','docs/aqueous.md','docs/photophysics.md','docs/orbitals.md',
        'docs/CALCULATION_IMPORT.md','docs/QUANTUM_FIELDS_PUBLIC.md','docs/LEGACY_ROUNDTRIP.md',
        'docs/nmr.md','docs/analysis.md','docs/drawing.md','docs/interchange.md','docs/updates.md','docs/workflows.md','docs/3d-runtime.md',
        'docs/naming-143.md','docs/naming-142.md','docs/materials-r19.md','docs/coordination-rule19.md','docs/nucleosides-r19.md','docs/naming-guide.md','docs/figure-text.md')) {
    $entries[$name] = Join-Path $root $name
}
foreach ($name in @('structure-and-naming.chemdoc','rule-17.chemdoc','rule-19.chemdoc','rule-20.chemdoc','rule-20-biochemical.chemdoc',
         'rule-21.chemdoc','rule-21-biochemical.chemdoc','rule-22.chemdoc','name-links.chemdoc','nbn-series.chemdoc','spectra.chemdoc','series.chemdoc','esterification.chemdoc',
         'allocation.chemdoc','stepwise.chemdoc','pyridine-r.chemdoc','repeat-unit.chemdoc','dimethyl-ndi.chemdoc','ndi-series.chemdoc',
         'route.chemdoc','objects.chemdoc','perspective-before.chemdoc','perspective-after.chemdoc','esterification.rsmi','aspirin.cdxml',
         'figure-text.chemdoc','aspirin.chemdoc','reaction-worksheet.chemdoc','reaction-worksheet.rxn',
         'series-sites.chemdoc','synthetic-record.chemdoc','linked-yield.chemdoc','lactic-acid-3d.sdf','carbon-skeleton.png',
         'simulated-abs.tsv','simulated-em.tsv','simulated-titration.tsv')) {
    $entries[$name] = Join-Path $root "examples/$name"
}
foreach ($name in @('route-layout.png','perspective-comparison.png')) {
    $entries["docs/$name"] = Join-Path $root "docs/images/$name"
}
foreach ($name in @('objects.webp','rx-arrange.webp','snap-reaction.webp')) {
    $entries["docs/$name"] = Join-Path $root "frontend/dist/guide/figs/$name"
}

# Portable examples sit beside the executable. Resolve links against the
# archive inventory without rewriting the original repository documents.
function Get-PortableGuideText([string]$FileName, [hashtable]$Files) {
    $text = [IO.File]::ReadAllText($Files[$FileName], [Text.Encoding]::UTF8)
    $text = $text.Replace('](../examples/', '](../').Replace('](../frontend/dist/guide/figs/', '](').Replace('](images/', '](')
    # A source-only file is a reference to the source archive, not a
    # clickable path in the desktop package.
    $text = $text -creplace '\[([^\]\r\n]+)\]\(\.\./((?:tools/rule22|frontend/dist/js)/[A-Za-z0-9_.-]+)\)', '$1 (`$2`)'
    return $text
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
            if ($name -clike 'docs/*.md') {
                $body = Get-PortableGuideText $name $entries
                $data = [Text.Encoding]::UTF8.GetBytes($body)
                $output = $entry.Open()
                try { $output.Write($data, 0, $data.Length) } finally { $output.Dispose() }
                continue
            }
            $inputFile = [IO.File]::OpenRead($entries[$name])
            try {
                $output = $entry.Open()
                try { $inputFile.CopyTo($output) } finally { $output.Dispose() }
            } finally { $inputFile.Dispose() }
        }
    } finally { $archive.Dispose() }
    & (Join-Path $PSScriptRoot 'check-portable-links.ps1') -ZipPath $temporary -RootFolder $folder
    $archiveLimit = if ($DesktopOnly) { 144MB } else { 176MB }
    if ((Get-Item -LiteralPath $temporary).Length -gt $archiveLimit) { throw 'ZIP exceeds the update limit for this edition.' }
    if ($SigningTool -or $SigningKey) {
        if (!$SigningTool -or !$SigningKey) { throw 'Supply both SigningTool and SigningKey.' }
        $public = (Get-Content -LiteralPath (Join-Path $root 'internal/distribution/key.pub') -Raw).Trim()
        $edition = if ($DesktopOnly) { 'desktop' } else { 'mcp' }
        & $SigningTool -archive $temporary -key $SigningKey -public $public -version $expectedVersion -edition $edition
        if ($LASTEXITCODE) { throw 'Package signature verification failed.' }
    }
    if ((Get-Item -LiteralPath $temporary).Length -gt $archiveLimit) { throw 'Final ZIP exceeds the update limit for this edition.' }
    [IO.File]::Move($temporary, $destination)
} finally {
    if ([IO.File]::Exists($manual)) { [IO.File]::Delete($manual) }
    if ([IO.File]::Exists($temporary)) { [IO.File]::Delete($temporary) }
}
