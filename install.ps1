$ErrorActionPreference = 'Stop'

$repo = 'amaniskandar04/MommyVibecodingCompanion'
$url = "https://github.com/$repo/releases/latest/download/mommyvibes.vsix"
$vsix = Join-Path $env:TEMP 'mommyvibes.vsix'

Write-Host "Downloading Mommy Vibes..."
Invoke-WebRequest -Uri $url -OutFile $vsix -UseBasicParsing

$codeCmd = $null
$code = Get-Command code -ErrorAction SilentlyContinue
if ($code) {
  $codeCmd = $code.Source
}
if (-not $codeCmd) {
  $candidate = Join-Path $env:LOCALAPPDATA 'Programs\Microsoft VS Code\bin\code.cmd'
  if (Test-Path $candidate) { $codeCmd = $candidate }
}

if (-not $codeCmd) {
  throw "VS Code CLI not found. Open VS Code, go to Extensions -> ... -> Install from VSIX..., and select $vsix"
}

Write-Host "Installing $vsix..."
& $codeCmd --install-extension $vsix --force

Write-Host ""
Write-Host "Installed. In VS Code:"
Write-Host "  1. Command Palette -> 'Mommy Vibes: Install OpenCode Bridge'"
Write-Host "  2. Command Palette -> 'Mommy Vibes: Test Voice Pack'"
Write-Host "  3. Use OpenCode in the VS Code terminal."
