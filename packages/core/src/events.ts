import { randomBytes } from "node:crypto";
import { appendFile, mkdir, readdir, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

/** The wire format the VS Code extension watches. Kept local to avoid a vscode dependency. */
export interface SpoolEvent {
  v?: 1;
  id?: string;
  ts?: number;
  sessionID: string;
  directory?: string;
  title?: string;
  trigger: string;
  category: string;
  notable: boolean;
  raw: string;
  reason?: string;
  meta?: Record<string, unknown>;
}

export async function pruneEvents(eventsDir: string, keep = 20): Promise<void> {
  try {
    const names = (await readdir(eventsDir)).filter((name) => name.endsWith(".json")).sort();
    const extra = names.length - keep;
    for (let index = 0; index < extra; index++) {
      await unlink(join(eventsDir, names[index]!)).catch(() => {});
    }
  } catch {
    // best effort
  }
}

/**
 * Write one event atomically so several windows/hook processes can race safely.
 * Returns the payload that was written.
 */
export async function writeSpoolEvent(
  spool: string,
  event: SpoolEvent,
): Promise<SpoolEvent & { id: string; ts: number }> {
  const eventsDir = join(spool, "events");
  await mkdir(eventsDir, { recursive: true });
  const id = event.id ?? `evt_${Date.now()}_${randomBytes(4).toString("hex")}`;
  const payload = { ...event, v: 1 as const, id, ts: event.ts ?? Date.now() };
  const tmp = join(eventsDir, `.${id}.tmp`);
  await writeFile(tmp, JSON.stringify(payload, null, 2), "utf8");
  await rename(tmp, join(eventsDir, `${id}.json`));
  await pruneEvents(eventsDir).catch(() => {});
  return payload;
}

export async function appendSpoolLog(spool: string, line: string): Promise<void> {
  await appendFile(join(spool, "bridge.log"), `${new Date().toISOString()} ${line}\n`).catch(() => {});
}
