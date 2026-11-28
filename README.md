# Mommy Vibecoding Companion

A local, flirty voice companion to hype you up. For OpenCode, Claude Code, and Codex sessions in VS Code. Tested only on OpenCode.

Your coding agent finishes a turn -> a small adapter classifies it (`success`, `comfort`, `milestone`, `checkin`) -> the extension plays a random **pack of pre-rendered lines** in Mommy's voice. No LLM, no TTS at runtime, no tokens, no model download.

Basically, Mommy sports you on every step of the way.

## Install from GitHub

**Option A - download the VSIX:**

1. Open [Releases](https://github.com/amaniskandar04/MommyVibecodingCompanion/releases/latest).
2. Download `mommyvibes.vsix`.
3. In VS Code: **Extensions** -> `...` menu -> **Install from VSIX...** -> select the file.
4. Reload the window.

Direct link:

```
https://github.com/amaniskandar04/MommyVibecodingCompanion/releases/latest/download/mommyvibes.vsix
```

**Option B - Windows one-liner:**

```powershell
irm https://github.com/amaniskandar04/MommyVibecodingCompanion/releases/latest/download/install.ps1 | iex
```

It downloads the latest VSIX and runs `code --install-extension`.

**Option C - macOS / Linux:**

```bash
curl -fsSL https://github.com/amaniskandar04/MommyVibecodingCompanion/releases/latest/download/install.sh | bash
```

Windows is the tested platform. macOS/Linux audio uses `afplay`/`paplay` and is best-effort for now.

The extension is not on the VS Code Marketplace yet. The GitHub VSIX is the supported install.

## After installing

1. Command Palette -> **Mommy Vibes: Install OpenCode Bridge**.
2. Start OpenCode in the VS Code terminal.
3. Command Palette -> **Mommy Vibes: Test Voice Pack** to hear a pack immediately.

The bridge writes one small entry into `~/.config/opencode/opencode.jsonc` and backs it up first. OpenCode reloads config live.

## Claude Code and Codex

The extension is agent-agnostic: it watches `~/.mommyvibes/events/`. Each agent only needs a small hook that writes one event.

1. Command Palette -> **Mommy Vibes: Install Claude Code Hook** and/or **Mommy Vibes: Install Codex Hook**.
2. Start a new agent session. In Codex, run `/hooks` once and trust the Mommy Vibes hook.
3. Finish a turn; a pack plays.

Where the hook is written:

| Agent | File | Hook |
|---|---|---|
| Claude Code | `~/.claude/settings.json` | `hooks.Stop` |
| Codex | `~/.codex/hooks.json` (or `$CODEX_HOME/hooks.json`) | `hooks.Stop` |

Both call:

```text
node "~/.mommyvibes/adapter/mommy-emit.mjs" --tool claude-code
node "~/.mommyvibes/adapter/mommy-emit.mjs" --tool codex
```

Node.js 18 or newer must be installed and on your `PATH` (Claude Code and Codex both need it). Existing settings are preserved, and a `*.mommyvibes.bak` copy is made before each edit. VS Code must be open so the extension can play the pack.

**Manual config.** Claude Code:

```json
{
  "hooks": {
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "node \"C:/Users/you/.mommyvibes/adapter/mommy-emit.mjs\" --tool claude-code",
            "timeout": 10,
            "async": true
          }
        ]
      }
    ]
  }
}
```

Codex uses the same shape in `~/.codex/hooks.json`.

**Outcome-aware packs:** Claude Code's transcript is parsed for tool results, so a failing test run becomes `comfort` and a passing one becomes `success`. Codex uses text-based classification (tests/build/failure words) because its transcript format is not a stable interface. Any other agent can emit directly:

```bash
node ~/.mommyvibes/adapter/mommy-emit.mjs --tool generic --category milestone
```

Use **Mommy Vibes: Remove Claude/Codex Hooks** to undo both hook edits.

## What it does

- **105 pre-rendered lines**, 24kHz 16-bit WAV:
  - 25 success
  - 20 comfort
  - 15 milestone
  - 23 check-in
  - 22 flirty / generic
- Default pack: **3 lines** - 2 from the matching category + 1 flirty.
- Shuffle bag avoids repeats; a new turn interrupts the current pack.
- `naughtyChance` (default 0.15) may swap one line for a suggestive line, at most one per pack.
- Runtime is instant WAV playback. No Pocket/ONNX/TTS dependency, no tokens, no cold model load.

The pack was rendered offline from a 21.8s reference with Pocket TTS HQ. Pocket is zero-shot; no model was trained. The renderer lives in `packages/voice-renderer/` and is not shipped with the extension.

## Settings

| Setting | Default | Notes |
|---|---|---|
| `mommyvibes.enabled` | `true` | Master switch |
| `mommyvibes.triggerMode` | `every-turn` | `every-turn` or `notable` |
| `mommyvibes.linesPerPrompt` | `3` | 1-5 lines per pack |
| `mommyvibes.gapMs` | `400` | Gap between lines |
| `mommyvibes.naughtyChance` | `0.15` | Chance of one suggestive line per pack |
| `mommyvibes.speakWhenUnfocused` | `true` | Play while another window is focused |

## Commands

| Command | What it does |
|---|---|
| Mommy Vibes: Menu | Everything below |
| Toggle Mommy | On/off |
| Mute for 1 Hour | Silence |
| Test Voice Pack | Play a success pack |
| Replay Last Pack | Replay the previous selection |
| Simulate a Voice Pack | Play a category pack without an agent |
| Install OpenCode Bridge | Add/repair the plugin entry |
| Install Claude Code Hook | Add the `Stop` hook to `~/.claude/settings.json` |
| Install Codex Hook | Add the `Stop` hook to `~/.codex/hooks.json` |
| Remove Claude/Codex Hooks | Remove Mommy's hook entries only |
| Open Transcript | Pack IDs/text + bridge status |

## Storage

- Installed extension: **~36 MB** (mostly the 105 WAVs)
- VSIX: **~31 MB**
- No `onnxruntime-node`, no Pocket model cache, no TTS model
- Runtime tokens: **0**

## Development

```powershell
npm install
npm run build
```

Press **F5** to run the extension development host.

Build the installable VSIX:

```powershell
npm run package
```

Output: `packages/extension/mommyvibes.vsix`.

## Re-rendering the voice pack

The renderer is dev-only:

```powershell
npm run render
```

It reads the reference from:

```
%APPDATA%\Code\User\globalStorage\local.mommyvibes\voices\pocket-v2.wav
```

and writes:

```
packages/extension/voicepack/*.wav
packages/extension/voicepack/manifest.json
```

Use a reference you own or have explicit permission to use. Do not publish a voice pack derived from a third party's voice without public redistribution rights. See `VOICE-LICENSE.md`.

## Privacy

- No cloud calls at runtime.
- The adapters only write a short event under `~/.mommyvibes/`.
- Claude Code's local transcript is read only to detect pass/fail tool results; nothing is copied into the event beyond a short summary.
- No code, prompts, or text are sent anywhere.

## License

Code: MIT. Voice pack: see `VOICE-LICENSE.md`.
