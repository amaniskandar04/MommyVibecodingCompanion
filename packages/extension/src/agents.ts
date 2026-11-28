import * as vscode from "vscode";
import { execFile } from "node:child_process";
import { existsSync } from "node:fs";
import { copyFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { hookFileStatus, installHookFile, removeHookFile, type HookTool } from "./hookconfig";
import { spoolDir } from "./paths";

export type AgentTool = HookTool;

const MARKER = "mommy-emit.mjs";

function claudeSettingsPath(): string {
  return join(homedir(), ".claude", "settings.json");
}

function codexHome(): string {
  return process.env.CODEX_HOME?.trim() || join(homedir(), ".codex");
}

function codexHooksPath(): string {
  return join(codexHome(), "hooks.json");
}

export function hookPath(tool: AgentTool): string {
  return tool === "claude-code" ? claudeSettingsPath() : codexHooksPath();
}

export async function checkNode(): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile("node", ["--version"], { timeout: 5000 }, (error, stdout) => {
      if (error) {
        reject(
          new Error(
            "Node.js is not on your PATH. Claude Code and Codex both need Node; install it from https://nodejs.org and try again.",
          ),
        );
        return;
      }
      resolve(stdout.trim());
    });
  });
}

export async function ensureAdapter(context: vscode.ExtensionContext): Promise<string> {
  const source = join(context.extensionPath, "dist", "adapter", "mommy-emit.mjs");
  if (!existsSync(source)) {
    throw new Error("Adapter bundle is missing. Reinstall the extension.");
  }
  const dir = join(spoolDir, "adapter");
  await mkdir(dir, { recursive: true });
  const target = join(dir, MARKER);
  await copyFile(source, target);
  return target;
}

export function hookCommand(script: string, tool: AgentTool): string {
  // Forward slashes work in Node, Git Bash, PowerShell and cmd on Windows.
  const normalized = script.replace(/\\/g, "/");
  return `node "${normalized}" --tool ${tool}`;
}

export async function installAgentHook(context: vscode.ExtensionContext, tool: AgentTool): Promise<string> {
  await checkNode();
  const script = await ensureAdapter(context);
  const file = hookPath(tool);
  await installHookFile(file, hookCommand(script, tool), tool);
  return file;
}

export async function removeAgentHooks(): Promise<string[]> {
  const removed: string[] = [];
  for (const tool of ["claude-code", "codex"] as const) {
    if (await removeHookFile(hookPath(tool), tool)) removed.push(hookPath(tool));
  }
  return removed;
}

export async function agentHookStatus(): Promise<{ claude: boolean; codex: boolean }> {
  return {
    claude: await hookFileStatus(hookPath("claude-code"), "claude-code"),
    codex: await hookFileStatus(hookPath("codex"), "codex"),
  };
}

export function codexHooksFile(): string {
  return codexHooksPath();
}
