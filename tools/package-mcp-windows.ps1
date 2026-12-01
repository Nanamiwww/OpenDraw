param(
    [Parameter(Mandatory)][string]$Executable,
    [Parameter(Mandatory)][string]$RuntimeDirectory,
    [Parameter(Mandatory)][string]$OutputZip
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$runtime = (Resolve-Path -LiteralPath $RuntimeDirectory).Path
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
foreach ($name in $runtimeFiles.Keys) {
    $source = Join-Path $runtime $name
    if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne $runtimeFiles[$name]) {
        throw "Unexpected Node.js distribution file: $name"
    }
    $entries["runtime/$name"] = $source
}
foreach ($name in @('LICENSE','THIRD_PARTY_LICENSES.txt','package.json','docs/MCP.md',
        'mcp/server.mjs','mcp/worker.mjs','mcp/chemistry.mjs','mcp/tools.mjs','mcp/config.mjs',
        'frontend/dist/lib/RDKit_minimal.js','frontend/dist/lib/RDKit_minimal.wasm')) {
    $entries[$name] = Join-Path $root $name
}
foreach ($name in @('structure-and-naming.chemdoc','rule-17.chemdoc')) {
    $entries[$name] = Join-Path $root "examples/$name"
}
$modules = Join-Path $root 'frontend/dist/js'
foreach ($module in Get-ChildItem -LiteralPath $modules -Filter '*.js' -File -Recurse) {
    $relative = $module.FullName.Substring($modules.Length + 1).Replace('\','/')
    $entries["frontend/dist/js/$relative"] = $module.FullName
}
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$temporary = Join-Path (Split-Path -Parent $destination) ([Guid]::NewGuid().ToString('N') + '.zip')
try {
    $archive = [IO.Compression.ZipFile]::Open($temporary, [IO.Compression.ZipArchiveMode]::Create)
    try {
        $names = [string[]]$entries.Keys
        [Array]::Sort($names, [StringComparer]::Ordinal)
        foreach ($name in $names) {
            $entry = $archive.CreateEntry($name, [IO.Compression.CompressionLevel]::Optimal)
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
    if ([IO.File]::Exists($temporary)) { [IO.File]::Delete($temporary) }
}
