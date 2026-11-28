import { createHash } from "node:crypto";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  appendSpoolLog,
  categoryForSignals,
  emptySignals,
  evaluateNotability,
  extractSpeechSummary,
  mergeSettings,
  sanitizeAssistantText,
  signalsFromText,
  writeSpoolEvent,
  type PresetCategory,
  type TriggerKind,
  type TurnSignals,
} from "@mommyvibes/core";
import { parseClaudeTranscript, readTranscriptTail, type HookPayload, type TranscriptTurn } from "./parse.js";

type Tool = "claude-code" | "codex" | "generic";

interface Options {
  tool: Tool;
  spool: string;
  category?: PresetCategory;
  trigger?: TriggerKind;
  force: boolean;
  verbose: boolean;
}

const CATEGORIES: PresetCategory[] = ["success", "comfort", "milestone", "checkin", "flirty"];

function parseArgs(argv: string[]): Options {
  const options: Options = {
    tool: "generic",
    spool: join(homedir(), ".mommyvibes"),
    force: false,
    verbose: false,
  };

  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index];
    const next = () => argv[++index];
    switch (arg) {
      case "--tool": {
        const value = next();
        options.tool = value === "claude-code" || value === "codex" ? value : "generic";
        break;
      }
      case "--spool": {
        const value = next();
        if (value) options.spool = value;
        break;
      }
      case "--category": {
        const value = next() as PresetCategory | undefined;
        if (value && CATEGORIES.includes(value)) options.category = value;
        break;
      }
      case "--trigger": {
        const value = next() as TriggerKind | undefined;
        if (value) options.trigger = value;
        break;
      }
      case "--force":
        options.force = true;
        break;
      case "--verbose":
        options.verbose = true;
        break;
    }
  }

  return options;
}

function log(options: Options, ...args: unknown[]): void {
  if (options.verbose) console.error("[mommyvibes:emit]", ...args);
}

async function readStdin(): Promise<string> {
  if (process.stdin.isTTY) return "";
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}

function parsePayload(raw: string): HookPayload {
  if (!raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function extensionIsAlive(spool: string): Promise<boolean> {
  try {
    const info = await stat(join(spool, "heartbeat"));
    return Date.now() - info.mtimeMs < 45_000;
  } catch {
    return false;
  }
}

async function readSettings(spool: string) {
  try {
    return mergeSettings(JSON.parse(await readFile(join(spool, "settings.json"), "utf8")));
  } catch {
    return mergeSettings({});
  }
}

function signalsFromTranscript(turn: TranscriptTurn): TurnSignals {
  const signals = emptySignals(turn.text);
  return {
    ...signals,
    failedTools: turn.failedTools,
    successfulTools: turn.successfulTools,
    edits: turn.edits,
    commits: turn.commits,
    testCommand: turn.testCommand,
    testPassed: turn.testPassed,
    testFailed: turn.testFailed,
    buildCommand: turn.buildCommand,
    buildPassed: turn.buildPassed,
    buildFailed: turn.buildFailed,
    durationMs: turn.durationMs,
    outcome: turn.failedTools > 0 && turn.successfulTools === 0 ? "failed" : "succeeded",
  };
}

async function duplicate(spool: string, key: string, hash: string): Promise<boolean> {
  const file = join(spool, "adapter-state.json");
  let state: Record<string, string> = {};
  try {
    const parsed = JSON.parse(await readFile(file, "utf8"));
    if (parsed && typeof parsed === "object") state = parsed;
  } catch {
    // first run
  }

  if (state[key] === hash) return true;

  state[key] = hash;
  const keys = Object.keys(state);
  for (const stale of keys.slice(0, Math.max(0, keys.length - 50))) delete state[stale];
  await mkdir(spool, { recursive: true });
  await writeFile(file, JSON.stringify(state, null, 2), "utf8");
  return false;
}

async function main(): Promise<number> {
  const options = parseArgs(process.argv.slice(2));
  const payload = parsePayload(await readStdin());

  if (payload.stop_hook_active === true) {
    log(options, "turn is being continued; skipping");
    return 0;
  }

  if (!options.force && !(await extensionIsAlive(options.spool))) {
    log(options, "no VS Code heartbeat; skipping");
    return 0;
  }

  const settings = await readSettings(options.spool);
  if (!settings.enabled) {
    log(options, "disabled in settings");
    return 0;
  }

  const text = String(payload.last_assistant_message ?? "").trim();
  let signals: TurnSignals | undefined;

  if (options.tool === "claude-code" && typeof payload.transcript_path === "string") {
    try {
      const turn = parseClaudeTranscript(await readTranscriptTail(payload.transcript_path));
      if (turn) {
        signals = signalsFromTranscript(turn);
        if (!signals.text) signals.text = text;
      }
    } catch (error) {
      log(options, "transcript read failed", error instanceof Error ? error.message : error);
    }
  }

  const raw = signals?.text || text;
  if (!raw && !options.category) {
    log(options, "nothing to classify");
    return 0;
  }

  if (!signals) signals = signalsFromText(raw);

  const evaluation = evaluateNotability(signals);
  const auto = categoryForSignals(signals, evaluation);
  const category = options.category ?? auto.category;
  const trigger = options.trigger ?? (options.category ? "manual" : auto.trigger);

  if (!options.category && settings.trigger.notableOnly && !evaluation.notable) {
    log(options, "not notable; skipping", evaluation.reasons.join("; "));
    return 0;
  }

  const sessionID = String(payload.session_id ?? payload.turn_id ?? payload.sessionID ?? `${options.tool}-session`);
  const sanitized = sanitizeAssistantText(raw);
  const summary = extractSpeechSummary(sanitized);
  const hash = createHash("sha1").update(`${category}:${trigger}:${summary}`).digest("hex").slice(0, 16);
  if (await duplicate(options.spool, `${options.tool}:${sessionID}`, hash)) {
    log(options, "duplicate turn; skipping");
    return 0;
  }

  const event = await writeSpoolEvent(options.spool, {
    sessionID,
    directory: typeof payload.cwd === "string" ? payload.cwd : undefined,
    trigger,
    category,
    notable: true,
    raw: summary || sanitized.slice(0, 420),
    reason: `${options.tool}: ${evaluation.reasons.join("; ") || category}`,
    meta: {
      durationMs: signals.durationMs,
      failedTools: signals.failedTools,
      successfulTools: signals.successfulTools,
      edits: signals.edits,
      commits: signals.commits,
      tool: options.tool,
    },
  });

  await appendSpoolLog(
    options.spool,
    `adapter=${options.tool} wrote trigger=${trigger} category=${category} session=${sessionID}`,
  );
  log(options, "wrote event", event.id, category, trigger);
  return 0;
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    // A hook must never break the agent; log quietly and succeed.
    console.error("[mommyvibes:emit]", error instanceof Error ? error.message : error);
    process.exit(0);
  });
