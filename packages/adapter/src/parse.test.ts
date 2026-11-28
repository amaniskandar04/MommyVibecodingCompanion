import { describe, expect, it } from "vitest";
import { parseClaudeTranscript } from "./parse.js";

function jsonl(entries: unknown[]): string {
  return entries.map((entry) => JSON.stringify(entry)).join("\n");
}

describe("parseClaudeTranscript", () => {
  it("reads the last turn and pairs tool results with commands", () => {
    const transcript = jsonl([
      { type: "user", message: { role: "user", content: "old prompt" } },
      { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "stale answer" }] } },
      { type: "user", message: { role: "user", content: "run the tests" } },
      {
        type: "assistant",
        timestamp: "2026-11-28T19:00:00.000Z",
        message: {
          role: "assistant",
          content: [
            { type: "text", text: "Running the suite now." },
            { type: "tool_use", id: "t1", name: "Bash", input: { command: "npm test" } },
            { type: "tool_use", id: "t2", name: "Write", input: { file_path: "a.ts" } },
          ],
        },
      },
      {
        type: "user",
        timestamp: "2026-11-28T19:00:12.000Z",
        message: {
          role: "user",
          content: [
            { type: "tool_result", tool_use_id: "t1", is_error: false, content: "12 passed" },
            { type: "tool_result", tool_use_id: "t2", is_error: false, content: "ok" },
          ],
        },
      },
      {
        type: "assistant",
        message: { role: "assistant", content: [{ type: "text", text: "All 12 tests pass. Done." }] },
      },
    ]);

    const turn = parseClaudeTranscript(transcript);
    expect(turn).toBeDefined();
    expect(turn!.text).toContain("All 12 tests pass");
    expect(turn!.text).not.toContain("stale answer");
    expect(turn!.testCommand).toBe(true);
    expect(turn!.testPassed).toBe(true);
    expect(turn!.testFailed).toBe(false);
    expect(turn!.edits).toBe(1);
    expect(turn!.successfulTools).toBe(2);
    expect(turn!.durationMs).toBe(12_000);
  });

  it("flags a failed test run", () => {
    const transcript = jsonl([
      { type: "user", message: { role: "user", content: "test it" } },
      {
        type: "assistant",
        message: {
          role: "assistant",
          content: [{ type: "tool_use", id: "t1", name: "Bash", input: { command: "npm run test" } }],
        },
      },
      {
        type: "user",
        message: {
          role: "user",
          content: [{ type: "tool_result", tool_use_id: "t1", is_error: true, content: "3 failing" }],
        },
      },
      { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "Three tests failed." }] } },
    ]);

    const turn = parseClaudeTranscript(transcript);
    expect(turn!.testFailed).toBe(true);
    expect(turn!.testPassed).toBe(false);
    expect(turn!.failedTools).toBe(1);
  });

  it("handles garbage and partial lines", () => {
    expect(parseClaudeTranscript("")).toBeUndefined();
    expect(parseClaudeTranscript("not json\n{broken\n")).toBeUndefined();
  });
});
