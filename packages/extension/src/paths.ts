import * as os from "node:os";
import * as path from "node:path";
import { mkdir } from "node:fs/promises";

export const spoolDir = path.join(os.homedir(), ".mommyvibes");
export const eventsDir = path.join(spoolDir, "events");
export const settingsFile = path.join(spoolDir, "settings.json");
export const heartbeatFile = path.join(spoolDir, "heartbeat");

export async function ensureDirs(): Promise<void> {
  await mkdir(eventsDir, { recursive: true });
}
