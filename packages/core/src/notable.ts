import type { NotableResult, TurnSignals } from "./types.js";

const SUMMARY_WORDS =
  /\b(all\s+\d*\s*tests?\s+(?:pass|passed|passing)|tests?\s+(?:pass|passed|passing)|build\s+(?:succeeded|success(?:ful)?|passed)|no\s+errors?|fixed|implemented|shipped|done)\b/i;

/**
 * Heuristic first pass. The bridge then asks a small LLM call to confirm,
 * so this intentionally leans toward "maybe interesting" rather than silence.
 */
export function evaluateNotability(signals: TurnSignals): NotableResult {
  const reasons: string[] = [];

  if (signals.outcome === "interrupted") {
    const reason = signals.interruptReason ?? "unknown";
    if (reason === "user" || reason === "shutdown") {
      return { notable: false, score: 0, trigger: "long-turn", reasons: [`interrupted:${reason}`] };
    }
  }

  const failed =
    signals.outcome === "failed" || signals.testFailed || signals.buildFailed || signals.failedTools > 0 && signals.successfulTools === 0;

  if (failed) {
    if (signals.testFailed) reasons.push("tests failed");
    if (signals.buildFailed) reasons.push("build failed");
    if (signals.outcome === "failed") reasons.push("turn failed");
    if (reasons.length === 0) reasons.push("tool failed");
    return { notable: true, score: 3, trigger: "turn-failed", reasons };
  }

  if (signals.testPassed || signals.buildPassed) {
    if (signals.testPassed) reasons.push("tests passed");
    if (signals.buildPassed) reasons.push("build passed");
    return { notable: true, score: 2, trigger: "test-pass", reasons };
  }

  if (signals.durationMs && signals.durationMs >= 90_000 && signals.outcome === "succeeded") {
    reasons.push("long turn finished");
    return { notable: true, score: 2, trigger: "long-turn", reasons };
  }

  if (signals.commits > 0) {
    reasons.push("commit created");
    return { notable: true, score: 2, trigger: "milestone", reasons };
  }

  if (signals.edits >= 3 || signals.successfulTools >= 5) {
    reasons.push("several changes landed");
    return { notable: true, score: 2, trigger: "milestone", reasons };
  }

  if (SUMMARY_WORDS.test(signals.text) && signals.outcome === "succeeded") {
    reasons.push("turn looked finished");
    return { notable: true, score: 1, trigger: "milestone", reasons };
  }

  return { notable: false, score: 0, trigger: "milestone", reasons };
}
