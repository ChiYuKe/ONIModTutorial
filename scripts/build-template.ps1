param(
    [string]$Source = $null,
    [string]$Output = $null
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$sourcePath = if ($Source) {
    (Resolve-Path -LiteralPath $Source).Path
} else {
    (Resolve-Path -LiteralPath (Join-Path $repoRoot 'template-source\ONIModTemplate')).Path
}
$outputPath = if ($Output) {
    if ([System.IO.Path]::IsPathRooted($Output)) { [System.IO.Path]::GetFullPath($Output) } else { [System.IO.Path]::GetFullPath((Join-Path $repoRoot $Output)) }
} else {
    [System.IO.Path]::GetFullPath((Join-Path $repoRoot 'public\templates\ONIModTemplate.zip'))
}
$outputDirectory = Split-Path -Parent $outputPath

if (-not (Test-Path -LiteralPath $outputDirectory)) {
    New-Item -ItemType Directory -Path $outputDirectory -Force | Out-Null
}

if (Test-Path -LiteralPath $outputPath) {
    Remove-Item -LiteralPath $outputPath -Force
}

$files = Get-ChildItem -LiteralPath $sourcePath -Recurse -File
if ($files.Count -eq 0) {
    throw "Template source is empty: $sourcePath"
}

Compress-Archive -Path (Join-Path $sourcePath '*') -DestinationPath $outputPath -CompressionLevel Optimal
Write-Output "Generated $outputPath from $sourcePath"
