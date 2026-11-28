import * as vscode from "vscode";
import { createHash } from "node:crypto";
import { watch } from "node:fs";
import { mkdir, open, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { MommyEvent } from "@mommyvibes/core";
import { eventsDir, spoolDir } from "./paths";

function isValidEvent(value: unknown): value is MommyEvent {
  if (!value || typeof value !== "object") return false;
  const event = value as Partial<MommyEvent>;
  const hasLine = typeof event.line === "string" && event.line.length > 0;
  const hasCategory = typeof event.category === "string" && event.category.length > 0;
  return (
    event.v === 1 &&
    typeof event.id === "string" &&
    typeof event.ts === "number" &&
    typeof event.sessionID === "string" &&
    (hasLine || hasCategory)
  );
}

async function readAndDelete(file: string): Promise<MommyEvent | undefined> {
  // Claim the file with an atomic rename first. Multiple VS Code windows can
  // watch the same spool; only the winner of the rename gets to speak.
  const claimed = `${file}.${process.pid}.${Date.now()}.processing`;
  try {
    await rename(file, claimed);
  } catch {
    return undefined;
  }

  try {
    const raw = await readFile(claimed, "utf8");
    const parsed = JSON.parse(raw);
    return isValidEvent(parsed) ? parsed : undefined;
  } catch (error) {
    console.log(`[mommyvibes] discarded bad event ${claimed}: ${error instanceof Error ? error.message : error}`);
    return undefined;
  } finally {
    await unlink(claimed).catch(() => {});
  }
}

export function watchEvents(onEvent: (event: MommyEvent) => void): vscode.Disposable {
  let disposed = false;
  const seen = new Set<string>();

  const scan = async () => {
    if (disposed) return;
    let names: string[];
    try {
      names = (await readdir(eventsDir)).filter((name) => name.endsWith(".json")).sort();
    } catch {
      return;
    }
    for (const name of names) {
      if (disposed) return;
      if (seen.has(name)) continue;
      seen.add(name);
      const event = await readAndDelete(join(eventsDir, name));
      if (event) onEvent(event);
    }
  };

  let watcher: ReturnType<typeof watch> | undefined;
  try {
    watcher = watch(eventsDir, { persistent: false }, () => void scan());
  } catch {
    // The polling interval below still works.
  }

  const timer = setInterval(() => void scan(), 2000);
  void scan();

  return new vscode.Disposable(() => {
    disposed = true;
    watcher?.close();
    clearInterval(timer);
  });
}

export async function writeSimulatedEvent(event: MommyEvent): Promise<void> {
  await mkdir(eventsDir, { recursive: true });
  await writeFile(join(eventsDir, `${event.id}.json`), JSON.stringify(event, null, 2), "utf8");
}

/**
 * Cross-window claim for a spoken line. Multiple VS Code windows can each load
 * the extension and watch the spool; only one of them should say a given line.
 */
export async function claimSpokenLine(key: string, ttlMs = 180_000): Promise<boolean> {
  const dir = join(spoolDir, "locks");
  await mkdir(dir, { recursive: true });

  const hash = createHash("sha1").update(key).digest("hex");
  const file = join(dir, hash);

  try {
    const info = await stat(file);
    if (Date.now() - info.mtimeMs > ttlMs) await unlink(file).catch(() => {});
  } catch {
    // no existing lock
  }

  try {
    const handle = await open(file, "wx");
    await handle.writeFile(String(Date.now()), "utf8");
    await handle.close();
    void pruneLocks(dir).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

async function pruneLocks(dir: string): Promise<void> {
  const now = Date.now();
  for (const name of await readdir(dir).catch(() => [] as string[])) {
    const file = join(dir, name);
    try {
      const info = await stat(file);
      if (now - info.mtimeMs > 15 * 60_000) await unlink(file);
    } catch {
      // best effort
    }
  }
}
