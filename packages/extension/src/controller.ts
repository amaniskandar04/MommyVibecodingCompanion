import * as vscode from "vscode";
import { appendFile } from "node:fs/promises";
import { join } from "node:path";
import {
  VoicePackSelector,
  categoryForTrigger,
  type MommyEvent,
  type MommySettings,
  type PresetCategory,
  type VoiceLine,
  type VoicePack,
} from "@mommyvibes/core";
import { readConfig, readTriggerMode, syncSettingsFile, touchHeartbeat } from "./config";
import { bridgeStatus, installBridge } from "./bridge";
import { agentHookStatus, codexHooksFile, installAgentHook, removeAgentHooks, type AgentTool } from "./agents";
import { ensureDirs, spoolDir } from "./paths";
import { watchEvents } from "./spool";
import { Player } from "./audio/player";
import { loadVoicePack, VoicePackPlayer } from "./voicepack";

interface PackConfig {
  linesPerPrompt: number;
  gapMs: number;
  naughtyChance: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function readPackConfig(): PackConfig {
  const config = vscode.workspace.getConfiguration("mommyvibes");
  return {
    linesPerPrompt: clamp(config.get("linesPerPrompt", 3), 1, 5),
    gapMs: clamp(config.get("gapMs", 400), 0, 3000),
    naughtyChance: clamp(config.get("naughtyChance", 0.15), 0, 1),
  };
}

export class MommyController implements vscode.Disposable {
  private readonly status: vscode.StatusBarItem;
  private readonly output: vscode.OutputChannel;
  private readonly player = new Player();
  private readonly packPlayer: VoicePackPlayer;
  private readonly seenEvents = new Set<string>();

  private settings: MommySettings;
  private voicePack: VoicePack | undefined;
  private selector: VoicePackSelector | undefined;
  private watcher: vscode.Disposable | undefined;
  private configListener: vscode.Disposable | undefined;
  private heartbeatTimer: NodeJS.Timeout | undefined;

  private mutedUntil = 0;
  private playing = false;
  private playToken = 0;
  private lastLines: VoiceLine[] = [];
  private lastCategory: PresetCategory = "success";
  private disposed = false;

  constructor(private readonly context: vscode.ExtensionContext) {
    this.output = vscode.window.createOutputChannel("Mommy Vibes");
    this.status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.status.command = "mommyvibes.showMenu";
    this.status.show();

    this.settings = readConfig();
    this.packPlayer = new VoicePackPlayer(context, this.player);

    this.registerCommands();
    void this.initialize();
  }

  private log(message: string): void {
    const stamp = new Date().toLocaleTimeString();
    this.output.appendLine(`[${stamp}] ${message}`);
    console.log(`[mommyvibes] ${message}`);
  }

  private async initialize(): Promise<void> {
    try {
      await ensureDirs();
      this.settings = readConfig();
      await syncSettingsFile(this.settings);
      touchHeartbeat();

      this.voicePack = await loadVoicePack(this.context);
      this.rebuildSelector();

      this.heartbeatTimer = setInterval(() => touchHeartbeat(), 15_000);
      this.heartbeatTimer.unref?.();

      this.watcher = watchEvents((event) =>
        void this.handleEvent(event).catch((error) => this.log(`event handler failed: ${this.errorText(error)}`)),
      );
      this.configListener = vscode.workspace.onDidChangeConfiguration(async (event) => {
        if (!event.affectsConfiguration("mommyvibes")) return;
        this.settings = readConfig();
        await syncSettingsFile(this.settings);
        if (!this.voicePack) this.voicePack = await loadVoicePack(this.context);
        this.rebuildSelector();
        this.updateStatus();
      });

      this.updateStatus();
      this.log(
        `ready - pack=${this.voicePack?.name ?? "none"} - lines=${this.voicePack?.lines.length ?? 0} - mode=${readTriggerMode()}`,
      );
    } catch (error) {
      this.log(`initialization failed: ${this.errorText(error)}`);
      vscode.window.showErrorMessage(`Mommy Vibes failed to start: ${this.errorText(error)}`);
    }
  }

  private rebuildSelector(): void {
    if (!this.voicePack) {
      this.selector = undefined;
      return;
    }
    this.selector = new VoicePackSelector(this.voicePack, readPackConfig().naughtyChance);
  }

  private updateStatus(): void {
    if (!this.settings.enabled) {
      this.status.text = "$(circle-slash) Mommy off";
      this.status.tooltip = "Mommy Vibes is disabled. Click to open the menu.";
      return;
    }
    if (Date.now() < this.mutedUntil) {
      const minutes = Math.max(1, Math.ceil((this.mutedUntil - Date.now()) / 60_000));
      this.status.text = `$(mute) Mommy muted ${minutes}m`;
      this.status.tooltip = "Click to unmute or open the menu.";
      return;
    }
    if (this.playing) {
      this.status.text = "$(unmute) Mommy speaking";
      this.status.tooltip = "Playing a voice pack.";
      return;
    }
    if (!this.voicePack) {
      this.status.text = "$(warning) Mommy: no voice pack";
      this.status.tooltip = "The bundled voice pack is missing. Reinstall the extension.";
      return;
    }

    this.status.text = "$(heart) Mommy";
    this.status.tooltip = `Mommy Vibes - ${this.voicePack.name} (${this.voicePack.lines.length} lines) - click for menu`;
  }

  private registerCommands(): void {
    const register = (command: string, callback: (...args: any[]) => any) => {
      this.context.subscriptions.push(vscode.commands.registerCommand(command, callback));
    };

    register("mommyvibes.showMenu", () => this.showMenu());
    register("mommyvibes.toggle", () => this.toggle());
    register("mommyvibes.mute", () => this.mute());
    register("mommyvibes.testVoice", () => this.testVoice());
    register("mommyvibes.speakLast", () => this.speakLast());
    register("mommyvibes.simulate", () => this.simulate());
    register("mommyvibes.installBridge", () => this.installBridge());
    register("mommyvibes.installClaudeHook", () => this.installAgentHook("claude-code"));
    register("mommyvibes.installCodexHook", () => this.installAgentHook("codex"));
    register("mommyvibes.removeAgentHooks", () => this.removeAgentHooks());
    register("mommyvibes.openTranscript", () => this.output.show(true));
  }

  async handleEvent(event: MommyEvent): Promise<void> {
    if (this.seenEvents.has(event.id)) return;
    this.seenEvents.add(event.id);
    if (this.seenEvents.size > 100) {
      const first = this.seenEvents.values().next().value;
      if (first) this.seenEvents.delete(first);
    }

    if (this.disposed || !this.settings.enabled) {
      this.log("skip (disabled)");
      return;
    }
    if (Date.now() < this.mutedUntil) {
      this.log("skip (muted)");
      return;
    }
    if (event.notable === false) return;
    if (Date.now() - event.ts > 5 * 60_000) {
      this.log("skip (stale event)");
      return;
    }
    if (!this.settings.speakWhenUnfocused && !vscode.window.state.focused) {
      this.log("skip (window unfocused)");
      return;
    }

    const category = event.category ?? categoryForTrigger(event.trigger);
    this.log(`received trigger=${event.trigger} category=${category} session=${event.sessionID}`);
    void appendFile(
      join(spoolDir, "transcript.log"),
      `${new Date().toISOString()} received trigger=${event.trigger} category=${category} session=${event.sessionID}\n`,
    ).catch(() => {});

    await this.playPack(category);
  }

  private async playPack(category: PresetCategory): Promise<void> {
    if (!this.voicePack || !this.selector) {
      this.log("no voice pack available");
      return;
    }
    const config = readPackConfig();
    const lines = this.selector.select(category, config.linesPerPrompt);
    if (lines.length === 0) {
      this.log(`no lines for category ${category}`);
      return;
    }
    await this.playLines(lines, category, config.gapMs);
  }

  private async playLines(lines: VoiceLine[], category: PresetCategory, gapMs: number): Promise<void> {
    const token = ++this.playToken;
    this.lastLines = lines;
    this.lastCategory = category;
    this.playing = true;
    this.packPlayer.stop();
    this.updateStatus();

    this.log(`pack ${category}: ${lines.map((line) => line.id).join(", ")}`);
    void appendFile(
      join(spoolDir, "transcript.log"),
      `${new Date().toISOString()} pack category=${category} ids=${lines.map((line) => line.id).join(",")} text=${JSON.stringify(
        lines.map((line) => line.text),
      )}\n`,
    ).catch(() => {});

    try {
      await this.packPlayer.play(lines, gapMs);
    } catch (error) {
      this.log(`pack playback failed: ${this.errorText(error)}`);
    } finally {
      if (token === this.playToken) {
        this.playing = false;
        this.updateStatus();
      }
    }
  }

  private async testVoice(): Promise<void> {
    if (!this.voicePack) {
      void vscode.window.showErrorMessage("The bundled voice pack is missing. Reinstall the extension.");
      return;
    }
    await this.playPack("success");
  }

  private async speakLast(): Promise<void> {
    if (this.lastLines.length === 0) {
      void vscode.window.showInformationMessage("Nothing to replay yet. Try 'Simulate Notable Moment'.");
      return;
    }
    const config = readPackConfig();
    await this.playLines(this.lastLines, this.lastCategory, config.gapMs);
  }

  private async simulate(): Promise<void> {
    const picks: Array<vscode.QuickPickItem & { category: PresetCategory }> = [
      { label: "$(check) Success", category: "success" },
      { label: "$(heart) Comfort", category: "comfort" },
      { label: "$(star) Milestone", category: "milestone" },
      { label: "$(clock) Check-in", category: "checkin" },
      { label: "$(smiley) Flirty", category: "flirty" },
    ];
    const picked = await vscode.window.showQuickPick(picks, { title: "Simulate a voice pack" });
    if (!picked) return;
    await this.playPack(picked.category);
  }

  private async toggle(): Promise<void> {
    const next = !this.settings.enabled;
    await vscode.workspace.getConfiguration("mommyvibes").update("enabled", next, vscode.ConfigurationTarget.Global);
    this.settings = readConfig();
    await syncSettingsFile(this.settings);
    if (!next) this.packPlayer.stop();
    this.updateStatus();
    void vscode.window.showInformationMessage(next ? "Mommy is on." : "Mommy is off.");
  }

  private async mute(): Promise<void> {
    if (Date.now() < this.mutedUntil) {
      this.mutedUntil = 0;
      this.updateStatus();
      void vscode.window.showInformationMessage("Mommy is back.");
      return;
    }
    this.mutedUntil = Date.now() + 60 * 60_000;
    this.packPlayer.stop();
    this.playing = false;
    this.updateStatus();
    void vscode.window.showInformationMessage("Mommy is muted for 1 hour.");
  }

  private async installBridge(): Promise<void> {
    try {
      const file = await installBridge(this.context);
      this.log(`bridge installed in ${file}`);
      void vscode.window.showInformationMessage(
        `OpenCode bridge installed in ${file}. OpenCode reloads config live - start a session and let her listen.`,
      );
    } catch (error) {
      const message = this.errorText(error);
      this.log(`bridge install failed: ${message}`);
      void vscode.window.showErrorMessage(`Could not install the bridge: ${message}`);
    }
  }

  private async installAgentHook(tool: AgentTool): Promise<void> {
    const label = tool === "claude-code" ? "Claude Code" : "Codex";
    try {
      const file = await installAgentHook(this.context, tool);
      this.log(`${label} hook installed in ${file}`);
      const followUp =
        tool === "codex"
          ? " In Codex, run /hooks once and trust the Mommy Vibes hook."
          : " Start a new Claude Code session so it picks up the hook.";
      void vscode.window.showInformationMessage(`${label} hook installed in ${file}.${followUp}`);
    } catch (error) {
      const message = this.errorText(error);
      this.log(`${label} hook install failed: ${message}`);
      void vscode.window.showErrorMessage(`Could not install the ${label} hook: ${message}`);
    }
  }

  private async removeAgentHooks(): Promise<void> {
    try {
      const files = await removeAgentHooks();
      if (files.length === 0) {
        void vscode.window.showInformationMessage("No Claude Code or Codex Mommy Vibes hooks were installed.");
        return;
      }
      this.log(`agent hooks removed from ${files.join(", ")}`);
      void vscode.window.showInformationMessage(`Removed Mommy Vibes hooks from ${files.join(", ")}.`);
    } catch (error) {
      const message = this.errorText(error);
      this.log(`agent hook removal failed: ${message}`);
      void vscode.window.showErrorMessage(`Could not remove the agent hooks: ${message}`);
    }
  }

  private async showMenu(): Promise<void> {
    const muted = Date.now() < this.mutedUntil;
    const items: Array<vscode.QuickPickItem & { action: string }> = [
      {
        label: this.settings.enabled ? "$(circle-slash) Turn Mommy off" : "$(heart) Turn Mommy on",
        action: "toggle",
      },
      { label: muted ? "$(unmute) Unmute now" : "$(mute) Mute for 1 hour", action: "mute" },
      { label: "$(play) Test voice pack", action: "test" },
      { label: "$(comment) Replay last pack", action: "last" },
      { label: "$(beaker) Simulate a voice pack", action: "simulate" },
      { label: "$(plug) Install OpenCode bridge", action: "bridge" },
      { label: "$(terminal) Install Claude Code hook", action: "claude" },
      { label: "$(terminal) Install Codex hook", action: "codex" },
      { label: "$(trash) Remove Claude/Codex hooks", action: "remove-hooks" },
      { label: "$(output) Open transcript", action: "transcript" },
      { label: "$(gear) Settings", action: "settings" },
      { label: "$(info) Diagnostics", action: "diagnostics" },
    ];

    const picked = await vscode.window.showQuickPick(items, {
      title: `Mommy Vibes - ${this.voicePack?.name ?? "no pack"}`,
      placeHolder: "What do you need, baby?",
    });
    if (!picked) return;

    switch (picked.action) {
      case "toggle":
        return this.toggle();
      case "mute":
        return this.mute();
      case "test":
        return this.testVoice();
      case "last":
        return this.speakLast();
      case "simulate":
        return this.simulate();
      case "bridge":
        return this.installBridge();
      case "claude":
        return this.installAgentHook("claude-code");
      case "codex":
        return this.installAgentHook("codex");
      case "remove-hooks":
        return this.removeAgentHooks();
      case "transcript":
        this.output.show(true);
        return;
      case "settings":
        await vscode.commands.executeCommand("workbench.action.openSettings", "mommyvibes");
        return;
      case "diagnostics":
        return this.showDiagnostics();
    }
  }

  private async showDiagnostics(): Promise<void> {
    const bridge = await bridgeStatus();
    const agentHooks = await agentHookStatus();
    const config = readPackConfig();
    const lines = [
      `enabled: ${this.settings.enabled}`,
      `voice pack: ${this.voicePack?.name ?? "(missing)"}`,
      `pack lines: ${this.voicePack?.lines.length ?? 0}`,
      `trigger mode: ${readTriggerMode()}`,
      `lines per pack: ${config.linesPerPrompt}`,
      `gap: ${config.gapMs}ms`,
      `naughty chance: ${config.naughtyChance}`,
      `bridge: ${bridge}`,
      `claude code hook: ${agentHooks.claude ? "installed" : "missing"}`,
      `codex hook: ${agentHooks.codex ? "installed" : "missing"}`,
      `codex hooks file: ${codexHooksFile()}`,
      `spool: ${spoolDir}`,
      `muted: ${Date.now() < this.mutedUntil}`,
      `playing: ${this.playing}`,
    ];
    this.output.appendLine("");
    this.output.appendLine("--- diagnostics ---");
    for (const line of lines) this.output.appendLine(line);
    this.output.show(true);
    void vscode.window.showInformationMessage("Mommy Vibes diagnostics written to the transcript.");
  }

  private errorText(error: unknown): string {
    return error instanceof Error ? error.message : String(error);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.heartbeatTimer) clearInterval(this.heartbeatTimer);
    this.watcher?.dispose();
    this.configListener?.dispose();
    this.packPlayer.stop();
    this.player.stop();
    this.status.dispose();
    this.output.dispose();
  }
}
