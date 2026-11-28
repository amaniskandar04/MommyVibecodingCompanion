import { isBuildCommand, isTestCommand } from "@mommyvibes/core";

export interface HookPayload {
  session_id?: string;
  transcript_path?: string | null;
  cwd?: string;
  hook_event_name?: string;
  last_assistant_message?: string | null;
  stop_hook_active?: boolean;
  turn_id?: string;
  [key: string]: unknown;
}

export interface TranscriptTurn {
  text: string;
  failedTools: number;
  successfulTools: number;
  edits: number;
  commits: number;
  testCommand: boolean;
  testPassed: boolean;
  testFailed: boolean;
  buildCommand: boolean;
  buildPassed: boolean;
  buildFailed: boolean;
  durationMs?: number;
}

interface ToolCommand {
  name: string;
  command: string;
  isEdit: boolean;
}

const EDIT_TOOL = /^(?:edit|write|patch|apply_patch|multi_edit|str_replace|multiedit|notebookedit)$/i;

function blocksOf(message: unknown): any[] {
  const content = (message as any)?.message?.content ?? (message as any)?.content;
  if (Array.isArray(content)) return content;
  if (typeof content === "string") return [{ type: "text", text: content }];
  return [];
}

function isHumanPrompt(entry: any): boolean {
  if (entry?.type !== "user") return false;
  const content = entry?.message?.content ?? entry?.content;
  if (typeof content === "string") return content.trim().length > 0;
  if (!Array.isArray(content)) return false;
  return content.some((block: any) => block?.type === "text" && String(block?.text ?? "").trim().length > 0);
}

function timestampOf(entry: any): number | undefined {
  const raw = entry?.timestamp ?? entry?.message?.timestamp;
  if (typeof raw === "number") return raw;
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return undefined;
}

/**
 * Parse a Claude Code JSONL transcript tail into the same turn signals the
 * OpenCode bridge produces. Only the last human prompt onward is considered.
 */
export function parseClaudeTranscript(jsonl: string): TranscriptTurn | undefined {
  const entries: any[] = [];
  for (const line of jsonl.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("{")) continue;
    try {
      entries.push(JSON.parse(trimmed));
    } catch {
      // A partial first line after slicing the tail is expected.
    }
  }
  if (entries.length === 0) return undefined;

  let start = 0;
  for (let index = entries.length - 1; index >= 0; index--) {
    if (isHumanPrompt(entries[index])) {
      start = index + 1;
      break;
    }
  }

  const turn = entries.slice(start);
  const texts: string[] = [];
  const commands = new Map<string, ToolCommand>();
  let failedTools = 0;
  let successfulTools = 0;
  let edits = 0;
  let commits = 0;
  let testCommand = false;
  let testPassed = false;
  let testFailed = false;
  let buildCommand = false;
  let buildPassed = false;
  let buildFailed = false;
  let firstTs: number | undefined;
  let lastTs: number | undefined;

  for (const entry of turn) {
    const ts = timestampOf(entry);
    if (ts !== undefined) {
      if (firstTs === undefined) firstTs = ts;
      lastTs = ts;
    }

    for (const block of blocksOf(entry)) {
      if (block?.type === "text" && typeof block.text === "string" && entry?.type === "assistant") {
        texts.push(block.text);
        continue;
      }
      if (block?.type === "tool_use") {
        const name = String(block.name ?? "");
        const input = block.input ?? {};
        const command =
          typeof input.command === "string"
            ? input.command
            : typeof input.cmd === "string"
              ? input.cmd
              : typeof input.script === "string"
                ? input.script
                : "";
        const isEdit = EDIT_TOOL.test(name);
        if (isEdit) edits++;
        if (typeof block.id === "string") {
          commands.set(block.id, { name, command, isEdit });
        }
        continue;
      }
      if (block?.type !== "tool_result") continue;

      const failed = block.is_error === true;
      if (failed) failedTools++;
      else successfulTools++;

      const info = typeof block.tool_use_id === "string" ? commands.get(block.tool_use_id) : undefined;
      if (!info || !info.command) continue;

      if (isTestCommand(info.command)) {
        testCommand = true;
        if (failed) testFailed = true;
        else testPassed = true;
      }
      if (isBuildCommand(info.command)) {
        buildCommand = true;
        if (failed) buildFailed = true;
        else buildPassed = true;
      }
      if (/\bgit\s+commit\b/i.test(info.command) && !failed) commits++;
    }
  }

  return {
    text: texts.join("\n\n"),
    failedTools,
    successfulTools,
    edits,
    commits,
    testCommand,
    testPassed,
    testFailed,
    buildCommand,
    buildPassed,
    buildFailed,
    durationMs: firstTs !== undefined && lastTs !== undefined && lastTs >= firstTs ? lastTs - firstTs : undefined,
  };
}

/** Read at most `maxBytes` from the end of a transcript without loading all of it. */
export async function readTranscriptTail(path: string, maxBytes = 2_000_000): Promise<string> {
  const { open } = await import("node:fs/promises");
  const handle = await open(path, "r");
  try {
    const info = await handle.stat();
    const length = Math.min(info.size, maxBytes);
    const buffer = Buffer.alloc(length);
    await handle.read(buffer, 0, length, info.size - length);
    let text = buffer.toString("utf8");
    if (info.size > length) {
      const newline = text.indexOf("\n");
      text = newline >= 0 ? text.slice(newline + 1) : "";
    }
    return text;
  } finally {
    await handle.close();
  }
}
