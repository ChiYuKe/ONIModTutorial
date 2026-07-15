param(
    [Parameter(Mandatory = $true)]
    [string]$GameManagedDir,
    [ValidateSet('Debug', 'Release')]
    [string]$Configuration = 'Release'
)

$ErrorActionPreference = 'Stop'
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$managedPath = (Resolve-Path -LiteralPath $GameManagedDir).Path
$requiredAssemblies = @(
    '0Harmony.dll',
    'Assembly-CSharp.dll',
    'Assembly-CSharp-firstpass.dll',
    'UnityEngine.CoreModule.dll'
)

foreach ($assembly in $requiredAssemblies) {
    $assemblyPath = Join-Path $managedPath $assembly
    if (-not (Test-Path -LiteralPath $assemblyPath)) {
        throw "Required game assembly was not found: $assemblyPath"
    }
}

$projects = Get-ChildItem -LiteralPath (Join-Path $repoRoot 'examples') -Filter '*.csproj' -Recurse
if ($projects.Count -eq 0) {
    throw 'No example projects were found.'
}

foreach ($project in $projects) {
    Write-Host "Building $($project.FullName)"
    & dotnet build $project.FullName --configuration $Configuration --nologo -p:GameManagedDir=$managedPath
    if ($LASTEXITCODE -ne 0) {
        throw "Example build failed: $($project.FullName)"
    }

    $projectDirectory = $project.Directory.FullName
    $modInfo = Join-Path $projectDirectory 'mod_info.yaml'
    $modYaml = Join-Path $projectDirectory 'mod.yaml'
    $modInfoText = Get-Content -Raw -LiteralPath $modInfo
    $modYamlText = Get-Content -Raw -LiteralPath $modYaml

    if ($modInfoText -match '(?m)^\s*supportedContent\s*:') {
        throw "Modern example contains deprecated supportedContent: $modInfo"
    }
    if ($modInfoText -notmatch '(?m)^\s*APIVersion\s*:\s*2\s*$') {
        throw "DLL example is missing APIVersion: 2: $modInfo"
    }
    if ($modYamlText -match '(?m)^\s*(version|requiredDlcId|dependencies)\s*:') {
        throw "mod.yaml contains package fields that belong elsewhere: $modYaml"
    }
}

Write-Host "Verified $($projects.Count) example projects against $managedPath"
