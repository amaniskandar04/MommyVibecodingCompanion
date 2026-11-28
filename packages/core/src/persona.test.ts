import { describe, expect, it } from "vitest";
import { fallbackLine } from "../src/persona.js";
import { DEFAULT_SETTINGS } from "../src/settings.js";
import { extractDetail, pickTemplate } from "../src/templates.js";
import type { RewriteDigest, TurnSignals } from "../src/types.js";

function signals(partial: Partial<TurnSignals> = {}): TurnSignals {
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

function digest(text: string, trigger: RewriteDigest["trigger"] = "test-pass"): RewriteDigest {
  return { text, trigger, signals: signals({ text }) };
}

describe("extractDetail", () => {
  it("pulls test counts", () => {
    expect(extractDetail("All 11 tests pass.")).toBe("all 11 tests passing");
    expect(extractDetail("All tests passed.")).toBe("all tests passing");
    expect(extractDetail("npm test passed: all 3 test files and 18 tests succeeded.")).toBe("all 18 tests passing");
    expect(extractDetail("Yes, the tests passed: all 18 tests across 3 test files succeeded.")).toBe(
      "all 18 tests passing",
    );
    expect(extractDetail("Yes, npm test passed (18 tests across 3 files).")).toBe("all 18 tests passing");
  });

  it("pulls a fixed thing", () => {
    expect(extractDetail("I fixed the auth race and added a test.")).toBe("fixed the auth race");
    expect(extractDetail("We implemented the billing webhook.")).toBe("implemented the billing webhook");
  });

  it("recognizes failures and clean builds", () => {
    expect(extractDetail("The auth test is failing.")).toBe("auth test failing");
    expect(extractDetail("Build succeeded after the fix.")).toBe("a clean build");
  });
});

describe("fallbackLine", () => {
  it("uses the actual wrap-up when possible", () => {
    const line = fallbackLine(DEFAULT_SETTINGS, digest("All 11 tests pass."));
    expect(line).toContain("11 tests");
    expect(line).toMatch(/good boy|Mommy|baby/i);
  });

  it("falls back to a template when there is no detail", () => {
    const line = fallbackLine(DEFAULT_SETTINGS, digest("It is done."));
    expect(line.length).toBeGreaterThan(0);
    expect(line).toMatch(/[.!?…]$/);
  });

  it("doting default uses good boy or Mommy", () => {
    const line = fallbackLine(DEFAULT_SETTINGS, digest("All 11 tests pass."));
    expect(line).toMatch(/good boy|Mommy/i);
    expect(line).toContain("Mommy");
  });

  it("never calls the work a brat", () => {
    for (const trigger of ["test-pass", "turn-failed", "milestone"] as const) {
      const line = pickTemplate(DEFAULT_SETTINGS, trigger, "seed");
      expect(line.toLowerCase()).not.toContain("brat");
    }
  });
});
