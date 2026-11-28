import { describe, expect, it } from "vitest";
import { categoryForSignals, emptySignals, signalsFromText } from "./classify.js";

describe("categoryForSignals", () => {
  it("comforts failed tests", () => {
    const result = categoryForSignals({ ...emptySignals(), testCommand: true, testFailed: true });
    expect(result.category).toBe("comfort");
    expect(result.trigger).toBe("turn-failed");
  });

  it("celebrates passing tests", () => {
    const result = categoryForSignals({ ...emptySignals(), testPassed: true });
    expect(result.category).toBe("success");
    expect(result.trigger).toBe("test-pass");
  });

  it("treats commits and edits as milestones", () => {
    expect(categoryForSignals({ ...emptySignals(), commits: 1 }).category).toBe("milestone");
    expect(categoryForSignals({ ...emptySignals(), edits: 3 }).category).toBe("milestone");
  });

  it("checks in after long turns", () => {
    expect(categoryForSignals({ ...emptySignals(), durationMs: 120_000 }).category).toBe("checkin");
  });
});

describe("signalsFromText", () => {
  it("detects tests and builds from prose", () => {
    const signals = signalsFromText("All 22 tests passed and the build succeeded.");
    expect(signals.testCommand).toBe(true);
    expect(signals.testPassed).toBe(true);
    expect(signals.buildPassed).toBe(true);
  });

  it("detects failing tests", () => {
    const signals = signalsFromText("2 tests failed, build failed.");
    expect(signals.testFailed).toBe(true);
    expect(signals.buildFailed).toBe(true);
  });
});
