# Read only the ZIP directory and bounded application guides. Never extract or open a link.
param(
    [Parameter(Mandatory)][string]$ZipPath,
    [Parameter(Mandatory)][string]$RootFolder
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

# Check the names and the actual Markdown inside the finished archive.
# A link may be valid in a checkout while pointing at an unpackaged subdirectory.
function Assert-ArchiveGuideLinks([string]$ZipPath, [string]$RootFolder) {
    $bundle = [IO.Compression.ZipFile]::OpenRead($ZipPath)
    try {
        $names = [Collections.Generic.HashSet[string]]::new([StringComparer]::Ordinal)
        foreach ($item in $bundle.Entries) {
            if ($item.Length -gt 0) { [void]$names.Add($item.FullName) }
        }
        $documents = 0
        $links = 0
        foreach ($item in $bundle.Entries) {
            # Only the application guides are authored for this distribution.
            # Third-party licenses and package READMEs retain upstream links.
            if ($item.FullName -cne "$RootFolder/QUICKSTART.md" -and
                !($item.FullName.StartsWith("$RootFolder/docs/", [StringComparison]::Ordinal) -and
                  $item.FullName.EndsWith('.md', [StringComparison]::OrdinalIgnoreCase))) { continue }
            if ($item.Length -gt 8MB) { throw "Guide too large: $($item.FullName)" }
            $reader = [IO.StreamReader]::new($item.Open(), [Text.Encoding]::UTF8)
            try { $text = $reader.ReadToEnd() } finally { $reader.Dispose() }
            # Ignore literal examples, including SMILES that resemble a Markdown link.
            $text = [regex]::Replace($text, '(?m)^```[^\n]*\n[\s\S]*?^```[^\n]*', '')
            $text = [regex]::Replace($text, '`[^`\n]*`', '')
            $documents++
            foreach ($match in [regex]::Matches($text, '\]\(([^\s)]+)\)')) {
                $ref = $match.Groups[1].Value
                if ($ref -match '^(#|https?://|mailto:)') { continue }
                $relative = [Uri]::UnescapeDataString(($ref -split '#', 2)[0])
                $parts = [Collections.Generic.List[string]]::new()
                $folder = $item.FullName.Substring(0, $item.FullName.LastIndexOf('/'))
                foreach ($segment in $folder.Split('/')) { $parts.Add($segment) }
                foreach ($segment in $relative.Split('/')) {
                    if ($segment -eq '.') { continue }
                    if ($segment -eq '..' -and $parts.Count -gt 1) {
                        $parts.RemoveAt($parts.Count - 1)
                    } elseif (!$segment -or $segment -eq '..' -or $segment -match '[:\\]') {
                        throw "Invalid offline link in $($item.FullName) to $ref"
                    } else {
                        $parts.Add($segment)
                    }
                }
                if ($parts[0] -cne $RootFolder -or !$names.Contains(($parts -join '/'))) {
                    throw "Missing offline link in $($item.FullName) to $ref"
                }
                $links++
            }
        }
        if (!$names.Contains("$RootFolder/QUICKSTART.md") -or !$names.Contains("$RootFolder/docs/CALCULATION_IMPORT.md")) {
            throw 'Missing quick start or calculation import guide.'
        }
        if (!$documents -or !$links) { throw 'No offline documentation or links were checked.' }
        Write-Output "Checked $documents archived Markdown files and $links relative links."
    } finally { $bundle.Dispose() }
}

Assert-ArchiveGuideLinks (Resolve-Path -LiteralPath $ZipPath).Path $RootFolder
