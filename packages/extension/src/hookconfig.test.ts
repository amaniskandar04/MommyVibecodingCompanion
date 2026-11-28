import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hookFileStatus, installHookFile, mergeStopHook, removeHookFile } from "./hookconfig";

const COMMAND = 'node "C:/Users/me/.mommyvibes/adapter/mommy-emit.mjs" --tool claude-code';

async function tempFile(name = "settings.json"): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "mommy-hooks-"));
  return join(dir, name);
}

describe("mergeStopHook", () => {
  it("adds a Stop handler and keeps unrelated settings", () => {
    const merged = mergeStopHook({ model: "opus", hooks: { Stop: [] } }, COMMAND, "claude-code");
    expect(merged.model).toBe("opus");
    expect((merged.hooks as any).Stop).toHaveLength(1);
    expect((merged.hooks as any).Stop[0].hooks[0].command).toBe(COMMAND);
  });

  it("does not duplicate an existing Mommy handler", () => {
    const once = mergeStopHook({}, COMMAND, "claude-code");
    const twice = mergeStopHook(once, COMMAND, "claude-code");
    expect((twice.hooks as any).Stop).toHaveLength(1);
  });

  it("keeps other Stop hooks", () => {
    const existing = { hooks: { Stop: [{ hooks: [{ type: "command", command: "echo other" }] }] } };
    const merged = mergeStopHook(existing, COMMAND, "claude-code");
    const commands = (merged.hooks as any).Stop.flatMap((group: any) => group.hooks.map((h: any) => h.command));
    expect(commands).toContain("echo other");
    expect(commands).toContain(COMMAND);
  });
});

describe("hook files", () => {
  it("creates the file when missing and reports installed", async () => {
    const file = await tempFile();
    await installHookFile(file, COMMAND, "claude-code");
    const parsed = JSON.parse(await readFile(file, "utf8"));
    expect(parsed.hooks.Stop[0].hooks[0].command).toBe(COMMAND);
    expect(await hookFileStatus(file, "claude-code")).toBe(true);
  });

  it("preserves comments in an existing settings file", async () => {
    const file = await tempFile();
    await writeFile(file, '{\n  // my settings\n  "model": "opus"\n}\n', "utf8");
    await installHookFile(file, COMMAND, "claude-code");
    const text = await readFile(file, "utf8");
    expect(text).toContain("// my settings");
    expect(text).toContain("mommy-emit.mjs");
    expect(await hookFileStatus(file, "claude-code")).toBe(true);
  });

  it("removes only Mommy's handler", async () => {
    const file = await tempFile();
    await writeFile(
      file,
      JSON.stringify({ hooks: { Stop: [{ hooks: [{ type: "command", command: "echo other" }] }] } }, null, 2),
      "utf8",
    );
    await installHookFile(file, COMMAND, "claude-code");
    expect(await removeHookFile(file, "claude-code")).toBe(true);
    const parsed = JSON.parse(await readFile(file, "utf8"));
    const commands = parsed.hooks.Stop.flatMap((group: any) => group.hooks.map((h: any) => h.command));
    expect(commands).toEqual(["echo other"]);
    expect(await hookFileStatus(file, "claude-code")).toBe(false);
  });

  it("is a no-op when the hook is absent", async () => {
    const file = await tempFile();
    await writeFile(file, "{}\n", "utf8");
    expect(await removeHookFile(file, "codex")).toBe(false);
  });
});
