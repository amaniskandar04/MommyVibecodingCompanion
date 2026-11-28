import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const extensionDir = join(root, "packages", "extension");
const stage = join(root, "_package", "extension");

await rm(stage, { recursive: true, force: true });
await mkdir(stage, { recursive: true });

await cp(join(extensionDir, "dist"), join(stage, "dist"), { recursive: true });
await cp(join(extensionDir, "voicepack"), join(stage, "voicepack"), { recursive: true });
await cp(join(extensionDir, "README.md"), join(stage, "README.md"));
await cp(join(extensionDir, ".vscodeignore"), join(stage, ".vscodeignore"));
await cp(join(root, "LICENSE"), join(stage, "LICENSE"));
await cp(join(root, "VOICE-LICENSE.md"), join(stage, "VOICE-LICENSE.md"));
await cp(join(root, "CHANGELOG.md"), join(stage, "CHANGELOG.md"));

const source = JSON.parse(await readFile(join(extensionDir, "package.json"), "utf8"));
delete source.private;
delete source.devDependencies;
delete source.scripts;
source.dependencies = {
  "jsonc-parser": "^3.3.1",
};
await writeFile(join(stage, "package.json"), `${JSON.stringify(source, null, 2)}\n`, "utf8");

console.log("installing production dependencies in", stage);
execFileSync("npm", ["install", "--omit=dev", "--no-audit", "--no-fund"], {
  cwd: stage,
  stdio: "inherit",
  shell: true,
});

console.log("packaging VSIX");
execFileSync(
  "npx",
  ["--yes", "@vscode/vsce", "package", "--allow-missing-repository"],
  { cwd: stage, stdio: "inherit", shell: true },
);

const vsix = join(stage, `mommyvibes-${source.version}.vsix`);
await cp(vsix, join(extensionDir, `mommyvibes-${source.version}.vsix`));
await cp(vsix, join(extensionDir, "mommyvibes.vsix"));
console.log("wrote", join(extensionDir, "mommyvibes.vsix"));





