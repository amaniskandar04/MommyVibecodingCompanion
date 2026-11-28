import * as esbuild from "esbuild";
import { cp, mkdir } from "node:fs/promises";

const watch = process.argv.includes("--watch");

const shared = {
  bundle: true,
  platform: "node",
  target: "node20",
  sourcemap: true,
  logLevel: "info",
  external: ["vscode", "jsonc-parser"],
};

async function build() {
  await mkdir("dist/bridge", { recursive: true });
  await mkdir("dist/adapter", { recursive: true });

  await esbuild.build({
    ...shared,
    entryPoints: ["src/extension.ts"],
    outfile: "dist/extension.js",
    format: "cjs",
  });

  await esbuild.build({
    bundle: true,
    platform: "node",
    target: "node20",
    format: "esm",
    sourcemap: false,
    logLevel: "info",
    external: ["@opencode/plugin"],
    entryPoints: ["../bridge/index.ts"],
    outfile: "dist/bridge/index.js",
  });

  await cp("../bridge/index.ts", "dist/bridge/index.ts").catch(() => {});

  await esbuild.build({
    bundle: true,
    platform: "node",
    target: "node18",
    format: "esm",
    sourcemap: false,
    logLevel: "info",
    entryPoints: ["../adapter/src/index.ts"],
    outfile: "dist/adapter/mommy-emit.mjs",
  });
}

await build();

if (watch) {
  const context = await esbuild.context({
    ...shared,
    entryPoints: ["src/extension.ts"],
    outfile: "dist/extension.js",
    format: "cjs",
  });
  await context.watch();
  console.log("watching extension");
}
