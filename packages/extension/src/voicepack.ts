import * as vscode from "vscode";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { VoiceLine, VoicePack } from "@mommyvibes/core";
import { Player } from "./audio/player";

const MANIFEST = "voicepack/manifest.json";

export async function loadVoicePack(context: vscode.ExtensionContext): Promise<VoicePack | undefined> {
  try {
    const file = join(context.extensionUri.fsPath, MANIFEST);
    const parsed = JSON.parse(await readFile(file, "utf8"));
    if (!parsed || !Array.isArray(parsed.lines) || parsed.lines.length === 0) {
      throw new Error("manifest has no lines");
    }
    return parsed as VoicePack;
  } catch (error) {
    console.log(`[mommyvibes] voice pack unavailable: ${error instanceof Error ? error.message : error}`);
    return undefined;
  }
}

export function voiceLinePath(context: vscode.ExtensionContext, line: VoiceLine): string {
  return join(context.extensionUri.fsPath, "voicepack", line.file);
}

export class VoicePackPlayer {
  private token = 0;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private readonly player: Player,
  ) {}

  stop(): void {
    this.token++;
    this.player.stop();
  }

  async play(lines: VoiceLine[], gapMs = 400): Promise<void> {
    const token = ++this.token;
    for (let index = 0; index < lines.length; index++) {
      if (token !== this.token) return;
      const line = lines[index]!;
      await this.player.play(voiceLinePath(this.context, line));
      if (token !== this.token) return;
      if (index < lines.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, gapMs));
      }
    }
  }
}
