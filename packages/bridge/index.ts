// @ts-nocheck
/**
 * Mommy Vibes bridge.
 *
 * Watches finished turns and writes a compact event with a category
 * (success / comfort / milestone / checkin). The VS Code extension owns the
 * pre-rendered voice pack and plays a random pack. No LLM, no TTS, no tokens.
 */
import { Plugin } from "@opencode/plugin";
import { randomBytes } from "node:crypto";
import { appendFile, mkdir, readFile, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import {
  evaluateNotability,
  extractSpeechSummary,
  mergeSettings,
  sanitizeAssistantText,
} from "@mommyvibes/core";

const EVENT_TYPES = [
  "session.execution.succeeded",
  "session.execution.failed",
  "session.execution.interrupted",
  "session.idle",
];

const lastEmitted = new Map();
const timers = new Map();
const inFlight = new Set();

function log(...args) {
  // eslint-disable-next-line no-console
  console.log("[mommyvibes]", ...args);
}

function defaultSpool() {
  return join(homedir(), ".mommyvibes");
}

async function readSettings(spool) {
  try {
    return mergeSettings(JSON.parse(await readFile(join(spool, "settings.json"), "utf8")));
  } catch {
    return mergeSettings({});
  }
}

async function extensionIsAlive(spool) {
  try {
    const info = await stat(join(spool, "heartbeat"));
    return Date.now() - info.mtimeMs < 45_000;
  } catch {
    return false;
  }
}

function findLastUserIndex(messages) {
  for (let index = messages.length - 1; index >= 0; index--) {
    if (messages[index]?.type === "user") return index;
  }
  return -1;
}

function isEditTool(name) {
  return /^(?:edit|write|patch|apply_patch|multi_edit|str_replace|multiedit)/i.test(name ?? "");
}

function extractTurn(messages, session, interruptReason) {
  const tail = messages.slice(findLastUserIndex(messages) + 1);
  const assistants = tail.filter((message) => message?.type === "assistant");

  const texts = [];
  let failedTools = 0;
  let successfulTools = 0;
  let edits = 0;
  let commits = 0;
  let testCommand = false;
  let buildCommand = false;
  let lastTestTool;
  let lastBuildTool;

  for (const message of assistants) {
    for (const part of message.content ?? []) {
      if (part?.type === "text" && typeof part.text === "string") {
        texts.push(part.text);
        continue;
      }
      if (part?.type !== "tool") continue;

      const status = part.state?.status;
      if (status === "error") failedTools++;
      else if (status === "completed") successfulTools++;

      if (isEditTool(part.name)) edits++;

      const input = part.state?.input ?? {};
      const command =
        typeof input.command === "string"
          ? input.command
          : typeof input.cmd === "string"
            ? input.cmd
            : typeof input.script === "string"
              ? input.script
              : "";

      if (!command) continue;

      if (/\bgit\s+commit\b/i.test(command) && status === "completed") commits++;

      const isTest =
        /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test\b|\b(?:jest|vitest|pytest|playwright|cypress|mocha)\b/i.test(
          command,
        );
      const isBuild =
        /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:build|typecheck|lint)\b|\b(?:tsc|eslint|vite\s+build|webpack|cargo\s+(?:build|check)|go\s+build|dotnet\s+build|mvn\s+package|gradle\s+build)\b/i.test(
          command,
        );

      if (isTest) {
        testCommand = true;
        lastTestTool = part;
      }
      if (isBuild) {
        buildCommand = true;
        lastBuildTool = part;
      }
    }
  }

  let testPassed = lastTestTool?.state?.status === "completed";
  let testFailed = lastTestTool?.state?.status === "error";
  let buildPassed = lastBuildTool?.state?.status === "completed";
  let buildFailed = lastBuildTool?.state?.status === "error";

  const raw = texts.join("\n\n");
  const sanitized = sanitizeAssistantText(raw);
  const text = extractSpeechSummary(sanitized);

  if (!testCommand) {
    if (/\b(?:all\s+)?\d*\s*tests?\s+(?:pass|passed|passing|succeed(?:ed)?)\b|\b\d+\s+passing\b/i.test(raw)) {
      testCommand = true;
      testPassed = true;
    } else if (/\b\d+\s+(?:tests?\s+)?failing\b|\btests?\s+failed\b/i.test(raw)) {
      testCommand = true;
      testFailed = true;
    }
  }
  if (!buildCommand) {
    if (/\bbuild\s+(?:succeeded|success(?:ful)?|passed|is green|green)\b/i.test(raw)) {
      buildCommand = true;
      buildPassed = true;
    } else if (/\bbuild\s+failed\b|\berror\s+TS\d+/i.test(raw)) {
      buildCommand = true;
      buildFailed = true;
    }
  }

  const firstCreated = assistants[0]?.time?.created;
  const lastCompleted = assistants[assistants.length - 1]?.time?.completed;
  const durationMs =
    typeof firstCreated === "number" && typeof lastCompleted === "number" && lastCompleted >= firstCreated
      ? lastCompleted - firstCreated
      : undefined;

  const outcome =
    session?.outcome === "failed" || session?.outcome === "interrupted"
      ? session.outcome
      : failedTools > 0 && successfulTools === 0
        ? "failed"
        : "succeeded";

  return {
    assistantID: assistants[assistants.length - 1]?.id,
    text,
    signals: {
      outcome,
      interruptReason,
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
      durationMs,
      text: sanitized,
    },
  };
}

function categoryFor(signals, evaluation) {
  if (
    signals.outcome === "failed" ||
    signals.testFailed ||
    signals.buildFailed ||
    (signals.failedTools > 0 && signals.successfulTools === 0)
  ) {
    return { category: "comfort", trigger: "turn-failed" };
  }
  if (signals.testPassed || signals.buildPassed) {
    return { category: "success", trigger: "test-pass" };
  }
  if (signals.commits > 0 || signals.edits >= 3) {
    return { category: "milestone", trigger: "milestone" };
  }
  if (signals.durationMs >= 90_000) {
    return { category: "checkin", trigger: "long-turn" };
  }
  if (evaluation?.trigger === "milestone") {
    return { category: "milestone", trigger: "milestone" };
  }
  return { category: "success", trigger: "test-pass" };
}

async function prune(eventsDir, keep) {
  try {
    const names = (await readdir(eventsDir)).filter((name) => name.endsWith(".json")).sort();
    const extra = names.length - keep;
    for (let index = 0; index < extra; index++) {
      await unlink(join(eventsDir, names[index])).catch(() => {});
    }
  } catch {
    // best effort
  }
}

async function writeEvent(spool, event) {
  const eventsDir = join(spool, "events");
  await mkdir(eventsDir, { recursive: true });
  const id = `evt_${Date.now()}_${randomBytes(4).toString("hex")}`;
  const payload = { ...event, v: 1, id, ts: Date.now() };
  const tmp = join(eventsDir, `.${id}.tmp`);
  await writeFile(tmp, JSON.stringify(payload, null, 2), "utf8");
  await rename(tmp, join(eventsDir, `${id}.json`));
  await prune(eventsDir, 20);
  await appendFile(
    join(spool, "bridge.log"),
    `${new Date().toISOString()} wrote trigger=${payload.trigger} category=${payload.category} session=${payload.sessionID}\n`,
  ).catch(() => {});
  log("wrote event", payload.trigger, payload.category);
}

export default Plugin.define({
  id: "mommyvibes.bridge",
  async setup(ctx) {
    const spool =
      typeof ctx.options?.spool === "string" && ctx.options.spool.trim() ? ctx.options.spool : defaultSpool();
    await mkdir(join(spool, "events"), { recursive: true });

    const controller = new AbortController();

    async function handle(sessionID, interruptReason) {
      if (inFlight.has(sessionID)) return;
      inFlight.add(sessionID);
      try {
        if (!(await extensionIsAlive(spool))) return;
        const settings = await readSettings(spool);
        if (!settings.enabled) return;

        let session;
        try {
          session = await ctx.session.get({ sessionID });
        } catch {
          return;
        }
        if (!session || session.parentID) return;

        let messages;
        try {
          messages = await ctx.session.context({ sessionID });
        } catch {
          return;
        }

        const turn = extractTurn(messages, session, interruptReason);
        if (!turn.text) return;

        const dedupeKey = `${turn.assistantID ?? "unknown"}:${turn.text.length}:${turn.text.slice(0, 80)}`;
        if (lastEmitted.get(sessionID) === dedupeKey) return;

        const evaluation = evaluateNotability(turn.signals);
        if (settings.trigger.notableOnly && !evaluation.notable) return;

        const { category, trigger } = categoryFor(turn.signals, evaluation);

        await writeEvent(spool, {
          sessionID,
          directory: session.location?.directory,
          title: session.title,
          trigger,
          category,
          notable: true,
          raw: turn.text,
          reason: evaluation.reasons.join("; ") || category,
          meta: {
            durationMs: turn.signals.durationMs,
            failedTools: turn.signals.failedTools,
            successfulTools: turn.signals.successfulTools,
            edits: turn.signals.edits,
            commits: turn.signals.commits,
          },
        });

        lastEmitted.set(sessionID, dedupeKey);
      } finally {
        inFlight.delete(sessionID);
      }
    }

    function schedule(sessionID, interruptReason) {
      const previous = timers.get(sessionID);
      if (previous) clearTimeout(previous);
      timers.set(
        sessionID,
        setTimeout(() => {
          timers.delete(sessionID);
          handle(sessionID, interruptReason).catch((error) => log("handle failed", error?.message ?? error));
        }, 1500),
      );
    }

    void (async () => {
      try {
        for await (const event of ctx.event.subscribe({
          types: EVENT_TYPES,
          signal: controller.signal,
        })) {
          const sessionID = event?.data?.sessionID;
          if (!sessionID) continue;
          schedule(sessionID, event?.data?.reason);
        }
      } catch (error) {
        if (!controller.signal.aborted) log("event stream ended", error?.message ?? error);
      }
    })();

    log("bridge ready", spool);

    return () => {
      controller.abort();
      for (const timer of timers.values()) clearTimeout(timer);
      timers.clear();
    };
  },
});
