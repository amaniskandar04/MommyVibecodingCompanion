import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { applyEdits, modify, parse, type ParseError } from "jsonc-parser";

export type HookTool = "claude-code" | "codex";

const MARKER = "mommy-emit.mjs";

export function isMommyHook(handler: any, tool: HookTool): boolean {
  const command = typeof handler?.command === "string" ? handler.command : "";
  return command.includes(MARKER) && command.includes(`--tool ${tool}`);
}

export function mergeStopHook(value: unknown, command: string, tool: HookTool): Record<string, unknown> {
  const root = value && typeof value === "object" ? { ...(value as Record<string, unknown>) } : {};
  const hooks = root.hooks && typeof root.hooks === "object" ? { ...(root.hooks as Record<string, unknown>) } : {};
  const groups = Array.isArray(hooks.Stop) ? (hooks.Stop as any[]) : [];

  const cleaned = groups
    .map((group) => {
      if (!group || typeof group !== "object") return group;
      const handlers = Array.isArray(group.hooks) ? group.hooks.filter((handler: any) => !isMommyHook(handler, tool)) : [];
      return { ...group, hooks: handlers };
    })
    .filter((group) => !group || typeof group !== "object" || (Array.isArray(group.hooks) && group.hooks.length > 0));

  cleaned.push({
    hooks: [{ type: "command", command, timeout: 10, async: true }],
  });

  hooks.Stop = cleaned;
  root.hooks = hooks;
  return root;
}

export function isHookInstalled(value: unknown, tool: HookTool): boolean {
  const groups = (value as any)?.hooks?.Stop;
  if (!Array.isArray(groups)) return false;
  return groups.some((group: any) =>
    Array.isArray(group?.hooks) ? group.hooks.some((handler: any) => isMommyHook(handler, tool)) : false,
  );
}

async function readJsonc(file: string): Promise<{ value: unknown; text: string; existed: boolean }> {
  if (!existsSync(file)) {
    return { value: {}, text: "{}\n", existed: false };
  }
  const text = await readFile(file, "utf8");
  const errors: ParseError[] = [];
  const value = parse(text, errors, { allowTrailingComma: true, disallowComments: false });
  if (errors.length > 0) {
    throw new Error(`Could not parse ${file}. Mommy left it alone.`);
  }
  return { value, text, existed: true };
}

async function backup(file: string, text: string, existed: boolean): Promise<void> {
  await mkdir(dirname(file), { recursive: true });
  if (existed) await writeFile(`${file}.mommyvibes.bak`, text, "utf8");
}

const FORMAT = { formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" } } as const;

export async function installHookFile(file: string, command: string, tool: HookTool): Promise<void> {
  const { value, text, existed } = await readJsonc(file);
  const updated = mergeStopHook(value, command, tool);
  const empty = text.trim() === "" || text.trim() === "{}";

  if (!existed || empty) {
    await backup(file, text, existed);
    await writeFile(file, `${JSON.stringify(updated, null, 2)}\n`, "utf8");
    return;
  }

  const edits = modify(text, ["hooks", "Stop"], (updated.hooks as any).Stop, FORMAT);
  await backup(file, text, existed);
  await writeFile(file, applyEdits(text, edits), "utf8");
}

export async function removeHookFile(file: string, tool: HookTool): Promise<boolean> {
  if (!existsSync(file)) return false;
  const { value, text, existed } = await readJsonc(file);
  const groups = Array.isArray((value as any)?.hooks?.Stop) ? (value as any).hooks.Stop : [];
  const cleaned = groups
    .map((group: any) => {
      if (!group || typeof group !== "object") return group;
      const handlers = Array.isArray(group.hooks) ? group.hooks.filter((handler: any) => !isMommyHook(handler, tool)) : [];
      return { ...group, hooks: handlers };
    })
    .filter((group: any) => !group || typeof group !== "object" || (Array.isArray(group.hooks) && group.hooks.length > 0));

  if (JSON.stringify(cleaned) === JSON.stringify(groups)) return false;

  const edits = modify(text, ["hooks", "Stop"], cleaned.length === 0 ? undefined : cleaned, FORMAT);
  await backup(file, text, existed);
  await writeFile(file, applyEdits(text, edits), "utf8");
  return true;
}

export async function hookFileStatus(file: string, tool: HookTool): Promise<boolean> {
  if (!existsSync(file)) return false;
  try {
    const { value } = await readJsonc(file);
    return isHookInstalled(value, tool);
  } catch {
    return false;
  }
}
