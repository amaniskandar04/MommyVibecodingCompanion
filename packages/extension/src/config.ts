import * as vscode from "vscode";
import { mkdir, writeFile } from "node:fs/promises";
import { mergeSettings, type MommySettings } from "@mommyvibes/core";
import { heartbeatFile, settingsFile, spoolDir } from "./paths";

export type TriggerMode = "every-turn" | "notable";

export function readTriggerMode(): TriggerMode {
  return vscode.workspace.getConfiguration("mommyvibes").get("triggerMode") === "notable"
    ? "notable"
    : "every-turn";
}

export function readConfig(): MommySettings {
  const config = vscode.workspace.getConfiguration("mommyvibes");
  const mode = readTriggerMode();
  return mergeSettings({
    enabled: config.get("enabled"),
    speakWhenUnfocused: config.get("speakWhenUnfocused"),
    trigger: {
      cooldownSeconds: 0,
      notableOnly: mode === "notable",
    },
  });
}

export async function syncSettingsFile(settings: MommySettings): Promise<void> {
  await mkdir(spoolDir, { recursive: true });
  await writeFile(settingsFile, JSON.stringify(settings, null, 2), "utf8");
}

export function touchHeartbeat(): void {
  void mkdir(spoolDir, { recursive: true })
    .then(() => writeFile(heartbeatFile, new Date().toISOString(), "utf8"))
    .catch(() => {});
}
