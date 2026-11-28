# Changelog

## 0.2.0

- Claude Code support: **Mommy Vibes: Install Claude Code Hook** adds a `Stop` hook to `~/.claude/settings.json`.
- Codex support: **Mommy Vibes: Install Codex Hook** adds a `Stop` hook to `~/.codex/hooks.json`.
- New bundled `mommy-emit` adapter classifies turns locally; no LLM, no tokens.
- Claude Code transcripts are parsed for tool results, so failing tests get comfort and passing tests get success.
- New **Remove Claude/Codex Hooks** command; other hooks and settings are preserved.
- `mommy-emit --tool generic --category <name>` lets any other agent emit a pack.

## 0.1.1

- Fix the Windows installer exit code; installers are now release assets.

## 0.1.0

- Initial release.
- 105 pre-rendered lines in the doting Mommy persona.
- Instant local voice-pack playback; no TTS, no LLM, no tokens.
- OpenCode bridge classifies turns into success / comfort / milestone / check-in.
- Configurable pack size, trigger mode, gap, and naughty chance.
- GitHub VSIX install + one-line installer scripts.
