# Compatibility wrapper for Windows PowerShell and PowerShell 7.
param(
    [Parameter(Position=0)]
    [ValidateSet("claude-code","codex","cursor","trae","agents-md","all","")]
    [string]$Platform = "",
    [Parameter(Position=1)]
    [string]$ProjectPath = "."
)
$ErrorActionPreference = "Stop"
$Installer = Join-Path $PSScriptRoot "scripts\install.mjs"
if (-not $Platform) {
    & node $Installer --help
} else {
    & node $Installer $Platform $ProjectPath
}
exit $LASTEXITCODE
