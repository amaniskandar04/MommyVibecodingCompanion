import { describe, expect, it } from "vitest";
import { evaluateNotability } from "../src/notable.js";
import type { TurnSignals } from "../src/types.js";

function signals(partial: Partial<TurnSignals>): TurnSignals {
  return {
    outcome: "succeeded",
    failedTools: 0,
    successfulTools: 1,
    edits: 0,
    commits: 0,
    testCommand: false,
    testPassed: false,
    testFailed: false,
    buildCommand: false,
    buildPassed: false,
    buildFailed: false,
    text: "",
    ...partial,
  };
}

describe("evaluateNotability", () => {
  it("notices passing tests", () => {
    const result = evaluateNotability(signals({ testCommand: true, testPassed: true }));
    expect(result.notable).toBe(true);
    expect(result.trigger).toBe("test-pass");
  });

  it("notices failures", () => {
    const result = evaluateNotability(signals({ outcome: "failed", failedTools: 2, testFailed: true }));
    expect(result.notable).toBe(true);
    expect(result.trigger).toBe("turn-failed");
    expect(result.score).toBe(3);
  });

  it("ignores a user interruption", () => {
    const result = evaluateNotability(signals({ outcome: "interrupted", interruptReason: "user" }));
    expect(result.notable).toBe(false);
  });

  it("notices a long finished turn", () => {
    const result = evaluateNotability(signals({ durationMs: 120_000 }));
    expect(result.notable).toBe(true);
    expect(result.trigger).toBe("long-turn");
  });

  it("stays quiet for routine work", () => {
    const result = evaluateNotability(signals({ successfulTools: 1, durationMs: 4_000 }));
    expect(result.notable).toBe(false);
  });
});
