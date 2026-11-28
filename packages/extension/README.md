# Mommy Vibes

Local flirty voice packs for OpenCode, Claude Code, and Codex sessions in VS Code.

The extension plays 105 pre-rendered lines in the doting Mommy persona. No TTS, no LLM, no tokens at runtime.

## Install

Download the latest VSIX from [Releases](https://github.com/amaniskandar04/MommyVibecodingCompanion/releases/latest), then in VS Code: **Extensions** -> `...` -> **Install from VSIX...**.

Windows one-liner:

```powershell
irm https://github.com/amaniskandar04/MommyVibecodingCompanion/releases/latest/download/install.ps1 | iex
```

After installing:

1. Command Palette -> **Mommy Vibes: Install OpenCode Bridge**
2. Optionally **Mommy Vibes: Install Claude Code Hook** or **Mommy Vibes: Install Codex Hook**
3. Command Palette -> **Mommy Vibes: Test Voice Pack**
4. Use your coding agent in the VS Code terminal.

Codex asks you to trust new hooks once: run `/hooks` in Codex and approve the Mommy Vibes hook.

See the repository README for settings, commands, storage, and development.
