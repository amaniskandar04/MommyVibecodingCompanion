import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LINES } from "./lines.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const packagesDir = resolve(here, "..");
const outDir = join(packagesDir, "extension", "voicepack");
const reference =
  process.env.MOMMY_REFERENCE ||
  join(process.env.APPDATA, "Code", "User", "globalStorage", "local.mommyvibes", "voices", "pocket-v2.wav");
const cacheDir = join(
  process.env.APPDATA,
  "Code",
  "User",
  "globalStorage",
  "local.mommyvibes",
  "models",
  "tts",
  "pocket",
);

await mkdir(outDir, { recursive: true });

if (!existsSync(reference)) {
  throw new Error(`Reference not found: ${reference}`);
}

function parseWav(input) {
  if (input.toString("ascii", 0, 4) !== "RIFF" || input.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error("Invalid WAV");
  }
  let offset = 12;
  let fmt;
  let data;
  while (offset + 8 <= input.length) {
    const id = input.toString("ascii", offset, offset + 4);
    const size = input.readUInt32LE(offset + 4);
    const body = offset + 8;
    if (id === "fmt " && body + 16 <= input.length) {
      fmt = {
        format: input.readUInt16LE(body),
        channels: input.readUInt16LE(body + 2),
        sampleRate: input.readUInt32LE(body + 4),
        bits: input.readUInt16LE(body + 14),
      };
    } else if (id === "data") {
      data = input.subarray(body, Math.min(body + size, input.length));
    }
    offset = body + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("WAV missing fmt/data");
  const bytes = fmt.bits / 8;
  const count = Math.floor(data.length / bytes);
  const samples = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const at = i * bytes;
    if (fmt.format === 3) samples[i] = data.readFloatLE(at);
    else if (fmt.bits === 16) samples[i] = data.readInt16LE(at) / 32768;
    else if (fmt.bits === 32) samples[i] = data.readInt32LE(at) / 2147483648;
    else if (fmt.bits === 24) {
      const value = data[at] | (data[at + 1] << 8) | (data[at + 2] << 16);
      const signed = value & 0x800000 ? value | 0xff000000 : value;
      samples[i] = signed / 8388608;
    } else throw new Error(`Unsupported bit depth ${fmt.bits}`);
  }
  return { ...fmt, samples };
}

function toPcm16Wav(input) {
  const { samples, sampleRate, channels } = parseWav(input);
  let mean = 0;
  for (const sample of samples) mean += sample;
  mean /= Math.max(1, samples.length);
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample - mean));
  const gain = peak > 1e-6 ? Math.min(0.89 / peak, 4) : 1;
  const dataSize = samples.length * 2;
  const out = Buffer.alloc(44 + dataSize);
  out.write("RIFF", 0, "ascii");
  out.writeUInt32LE(36 + dataSize, 4);
  out.write("WAVE", 8, "ascii");
  out.write("fmt ", 12, "ascii");
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(channels, 22);
  out.writeUInt32LE(sampleRate, 24);
  out.writeUInt32LE(sampleRate * channels * 2, 28);
  out.writeUInt16LE(channels * 2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36, "ascii");
  out.writeUInt32LE(dataSize, 40);
  let offset = 44;
  for (const sample of samples) {
    const value = Math.max(-1, Math.min(1, (sample - mean) * gain));
    out.writeInt16LE(Math.round(value * 32767), offset);
    offset += 2;
  }
  return { wav: out, durationSec: samples.length / channels / sampleRate, sampleRate, channels };
}

const { PocketTTS } = await import("pocket-tts");
console.log(`Loading Pocket with ${reference}`);
const tts = await PocketTTS.load({
  mode: "local",
  language: "english_2026-04",
  voice: reference,
  cacheDir,
  numThreads: 4,
  temperature: 0.5,
  lsdSteps: 5,
});

const manifest = [];
for (let index = 0; index < LINES.length; index++) {
  const line = LINES[index];
  const file = `${line.id}.wav`;
  const path = join(outDir, file);
  const started = Date.now();

  if (existsSync(path)) {
    const { durationSec } = toPcm16Wav(await readFile(path));
    manifest.push({ ...line, file, durationSec: Number(durationSec.toFixed(2)) });
    console.log(`[${index + 1}/${LINES.length}] ${line.id} exists (${durationSec.toFixed(1)}s)`);
    continue;
  }

  let result;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      result = await tts.synthesize(line.text);
      break;
    } catch (error) {
      console.error(`[${index + 1}/${LINES.length}] ${line.id} attempt ${attempt} failed: ${error?.message ?? error}`);
      if (attempt === 2) break;
    }
  }
  if (!result) continue;

  const normalized = toPcm16Wav(Buffer.from(result.wav ?? result));
  await writeFile(path, normalized.wav);
  manifest.push({ ...line, file, durationSec: Number(normalized.durationSec.toFixed(2)) });
  console.log(
    `[${index + 1}/${LINES.length}] ${line.id} ${normalized.durationSec.toFixed(1)}s in ${Date.now() - started}ms`,
  );
}

await tts.close?.();

manifest.sort((a, b) => a.id.localeCompare(b.id));
const payload = {
  version: 1,
  name: "mommy-doting",
  generatedAt: new Date().toISOString(),
  sampleRate: 24000,
  channels: 1,
  lines: manifest,
};
await writeFile(join(outDir, "manifest.json"), JSON.stringify(payload, null, 2));
console.log(`Wrote ${manifest.length}/${LINES.length} lines to ${outDir}`);
if (manifest.length !== LINES.length) process.exitCode = 1;
