import type { NotableResult, PresetCategory, TriggerKind, TurnSignals } from "./types.js";

export interface TurnClassification {
  category: PresetCategory;
  trigger: TriggerKind;
}

const TEST_COMMAND =
  /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?test\b|\b(?:jest|vitest|pytest|playwright|cypress|mocha)\b/i;
const BUILD_COMMAND =
  /\b(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:build|typecheck|lint)\b|\b(?:tsc|eslint|vite\s+build|webpack|cargo\s+(?:build|check)|go\s+build|dotnet\s+build|mvn\s+package|gradle\s+build)\b/i;
const TEST_PASSED =
  /\b(?:all\s+)?\d*\s*tests?\s+(?:pass|passed|passing|succeed(?:ed)?)\b|\b\d+\s+passing\b/i;
const TEST_FAILED = /\b\d+\s+(?:tests?\s+)?failing\b|\btests?\s+failed\b/i;
const BUILD_PASSED = /\bbuild\s+(?:succeeded|success(?:ful)?|passed|is green|green)\b/i;
const BUILD_FAILED = /\bbuild\s+failed\b|\berror\s+TS\d+/i;

/**
 * Map a finished turn onto one of the pre-rendered voice-pack categories.
 * Used by every adapter so OpenCode, Claude Code and Codex behave the same.
 */
export function categoryForSignals(
  signals: TurnSignals,
  evaluation?: Pick<NotableResult, "trigger">,
): TurnClassification {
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
  if ((signals.durationMs ?? 0) >= 90_000) {
    return { category: "checkin", trigger: "long-turn" };
  }
  if (evaluation?.trigger === "milestone") {
    return { category: "milestone", trigger: "milestone" };
  }
  return { category: "success", trigger: "test-pass" };
}

export function emptySignals(text = ""): TurnSignals {
  return {
    outcome: "succeeded",
    failedTools: 0,
    successfulTools: 0,
    edits: 0,
    commits: 0,
    testCommand: false,
    testPassed: false,
    testFailed: false,
    buildCommand: false,
    buildPassed: false,
    buildFailed: false,
    text,
  };
}

export function isTestCommand(command: string): boolean {
  return TEST_COMMAND.test(command);
}

export function isBuildCommand(command: string): boolean {
  return BUILD_COMMAND.test(command);
}

/** Signals inferred from assistant prose alone, for agents without tool data. */
export function signalsFromText(raw: string, overrides: Partial<TurnSignals> = {}): TurnSignals {
  const signals = emptySignals(raw);
  signals.testCommand = TEST_COMMAND.test(raw);
  signals.buildCommand = BUILD_COMMAND.test(raw);

  if (signals.testCommand) {
    signals.testPassed = TEST_PASSED.test(raw);
    signals.testFailed = TEST_FAILED.test(raw);
  } else if (TEST_PASSED.test(raw)) {
    signals.testCommand = true;
    signals.testPassed = true;
  } else if (TEST_FAILED.test(raw)) {
    signals.testCommand = true;
    signals.testFailed = true;
  }

  if (signals.buildCommand) {
    signals.buildPassed = BUILD_PASSED.test(raw);
    signals.buildFailed = BUILD_FAILED.test(raw);
  } else if (BUILD_PASSED.test(raw)) {
    signals.buildCommand = true;
    signals.buildPassed = true;
  } else if (BUILD_FAILED.test(raw)) {
    signals.buildCommand = true;
    signals.buildFailed = true;
  }

  return { ...signals, ...overrides };
}
