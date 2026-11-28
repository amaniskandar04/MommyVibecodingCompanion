#!/usr/bin/env bash
set -euo pipefail

REPO="amaniskandar04/MommyVibecodingCompanion"
URL="https://github.com/${REPO}/releases/latest/download/mommyvibes.vsix"
TMP="${TMPDIR:-/tmp}/mommyvibes.vsix"

echo "Downloading Mommy Vibes..."
curl -fL "$URL" -o "$TMP"

CODE_BIN="$(command -v code || true)"
if [ -z "$CODE_BIN" ] && [ -x "/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code" ]; then
  CODE_BIN="/Applications/Visual Studio Code.app/Contents/Resources/app/bin/code"
fi
if [ -z "$CODE_BIN" ]; then
  echo "VS Code CLI not found. Open VS Code -> Extensions -> ... -> Install from VSIX... and select $TMP"
  exit 1
fi

echo "Installing $TMP..."
"$CODE_BIN" --install-extension "$TMP" --force
"$CODE_BIN" --uninstall-extension local.mommyvibes >/dev/null 2>&1 || true

echo ""
echo "Installed. In VS Code:"
echo "  1. Command Palette -> 'Mommy Vibes: Install OpenCode Bridge'"
echo "  2. Command Palette -> 'Mommy Vibes: Test Voice Pack'"
echo "  3. Use OpenCode in the VS Code terminal."
