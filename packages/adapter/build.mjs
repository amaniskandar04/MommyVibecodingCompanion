import * as esbuild from "esbuild";

await esbuild.build({
  bundle: true,
  platform: "node",
  target: "node18",
  format: "esm",
  sourcemap: false,
  logLevel: "info",
  entryPoints: ["src/index.ts"],
  outfile: "dist/mommy-emit.mjs",
});
