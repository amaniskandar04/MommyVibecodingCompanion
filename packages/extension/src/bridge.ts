import * as vscode from "vscode";
import { existsSync } from "node:fs";
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { applyEdits, modify, parse, type ParseError } from "jsonc-parser";
import { spoolDir } from "./paths";

const OPENCODE_DIR = join(homedir(), ".config", "opencode");

function configPath(): string {
  const jsonc = join(OPENCODE_DIR, "opencode.jsonc");
  const json = join(OPENCODE_DIR, "opencode.json");
  if (existsSync(jsonc)) return jsonc;
  if (existsSync(json)) return json;
  return jsonc;
}

function bridgeDir(): string {
  return join(spoolDir, "bridge");
}

export function bridgeSource(context: vscode.ExtensionContext): string {
  return join(context.extensionPath, "dist", "bridge", "index.js");
}

async function readConfigText(file: string): Promise<{ text: string; existed: boolean }> {
  if (!existsSync(file)) {
    return { text: '{\n  "$schema": "https://opencode.ai/config.json"\n}\n', existed: false };
  }
  return { text: await readFile(file, "utf8"), existed: true };
}

function parsePlugins(text: string): any[] {
  const errors: ParseError[] = [];
  const parsed = parse(text, errors, { allowTrailingComma: true, disallowComments: false });
  if (errors.length > 0) {
    throw new Error("Could not parse your OpenCode config. I left it alone.");
  }
  return Array.isArray(parsed?.plugins) ? parsed.plugins : [];
}

export async function installBridge(context: vscode.ExtensionContext): Promise<string> {
  const source = bridgeSource(context);
  if (!existsSync(source)) {
    throw new Error("Bridge bundle is missing. Run 'npm run build' first.");
  }

  const dir = bridgeDir();
  await mkdir(dir, { recursive: true });
  await copyFile(source, join(dir, "index.js"));

  const file = configPath();
  await mkdir(OPENCODE_DIR, { recursive: true });
  const { text, existed } = await readConfigText(file);
  const plugins = parsePlugins(text);

  const entry = {
    package: dir,
    options: { spool: spoolDir },
  };

  const index = plugins.findIndex((plugin) => {
    const value = typeof plugin === "string" ? plugin : plugin?.package;
    return typeof value === "string" && resolve(value) === resolve(dir);
  });

  if (index >= 0) {
    plugins[index] = entry;
  } else {
    plugins.push(entry);
  }

  const edits = modify(text, ["plugins"], plugins, {
    formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
  });
  const updated = applyEdits(text, edits);

  if (existed) {
    await writeFile(`${file}.mommyvibes.bak`, text, "utf8");
  }
  await writeFile(file, updated, "utf8");
  return file;
}

export async function uninstallBridge(): Promise<string | undefined> {
  const file = configPath();
  if (!existsSync(file)) return undefined;
  const text = await readFile(file, "utf8");
  const plugins = parsePlugins(text);
  const filtered = plugins.filter((plugin) => {
    const value = typeof plugin === "string" ? plugin : plugin?.package;
    return !(typeof value === "string" && resolve(value) === resolve(bridgeDir()));
  });
  const edits = modify(text, ["plugins"], filtered, {
    formattingOptions: { insertSpaces: true, tabSize: 2, eol: "\n" },
  });
  await writeFile(file, applyEdits(text, edits), "utf8");
  return file;
}

export async function bridgeStatus(): Promise<"installed" | "missing" | "unknown"> {
  const file = configPath();
  if (!existsSync(file)) return "missing";
  try {
    const plugins = parsePlugins(await readFile(file, "utf8"));
    return plugins.some((plugin) => {
      const value = typeof plugin === "string" ? plugin : plugin?.package;
      return typeof value === "string" && resolve(value) === resolve(bridgeDir());
    })
      ? "installed"
      : "missing";
  } catch {
    return "unknown";
  }
}
