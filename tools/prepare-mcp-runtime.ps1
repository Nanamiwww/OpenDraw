[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)][string]$Destination,
    [string]$Archive
)

$ErrorActionPreference = 'Stop'
$version = 'v24.23.0'
$prefix = "node-$version-win-x64"
# https://nodejs.org/dist/v24.23.0/SHASUMS256.txt
$expectedHash = '7f8cb5585b380e593928948c25f94dedea987f5f5a8d51fbbf3b2a1511cc8772'

$destinationPath = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Destination)
if (Test-Path -LiteralPath $destinationPath) { throw 'Destination already exists. Choose a new directory.' }
$parent = [IO.Path]::GetDirectoryName($destinationPath)
$stage = Join-Path $parent ('.opendraw-runtime-' + [guid]::NewGuid().ToString('N'))
$null = New-Item -ItemType Directory -Path $stage
$download = Join-Path $stage 'node.zip'
try {
    if ($Archive) {
        $zipPath = (Get-Item -LiteralPath $Archive).FullName
    } else {
        Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/$version/$prefix.zip" -OutFile $download
        $zipPath = $download
    }
    if ((Get-FileHash -LiteralPath $zipPath -Algorithm SHA256).Hash -ne $expectedHash) {
        throw 'Node.js archive does not match the pinned official SHA-256.'
    }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [IO.Compression.ZipFile]::OpenRead($zipPath)
    try {
        foreach ($file in @{'node.exe' = 'node.exe'; 'LICENSE' = 'LICENSE-node.txt'}.GetEnumerator()) {
            $entry = $zip.GetEntry("$prefix/$($file.Key)")
            [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $stage $file.Value))
        }
    } finally { $zip.Dispose() }

    if (Test-Path -LiteralPath $download) { [IO.File]::Delete($download) }
    [IO.Directory]::Move($stage, $destinationPath)
} finally {
    if ([IO.Directory]::Exists($stage)) {
        foreach ($name in @('node.exe', 'LICENSE-node.txt', 'node.zip')) { [IO.File]::Delete((Join-Path $stage $name)) }
        [IO.Directory]::Delete($stage)
    }
}
