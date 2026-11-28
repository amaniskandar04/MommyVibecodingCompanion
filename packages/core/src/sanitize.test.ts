import { describe, expect, it } from "vitest";
import { cleanSpokenLine, extractSpeechSummary, sanitizeAssistantText, truncateWords } from "../src/sanitize.js";

describe("sanitizeAssistantText", () => {
  it("removes code fences, paths, links and emphasis", () => {
    const input = [
      "## Done",
      "",
      "I fixed the **login bug** in `src/auth/login.ts:42`.",
      "See [the docs](https://example.com/docs).",
      "",
      "```ts",
      "const token = await login()",
      "```",
      "",
      "All 12 tests pass.",
    ].join("\n");

    const output = sanitizeAssistantText(input);
    expect(output).toContain("I fixed the login bug");
    expect(output).toContain("All 12 tests pass.");
    expect(output).not.toContain("```");
    expect(output).not.toContain("login.ts");
    expect(output).not.toContain("https://");
    expect(output).not.toContain("**");
  });

  it("drops diff noise and table separators", () => {
    const input = ["Summary:", "", "--- a/foo.ts", "+++ b/foo.ts", "@@ -1 +1 @@", "| --- | --- |", "Added the widget."].join(
      "\n",
    );
    const output = sanitizeAssistantText(input);
    expect(output).toContain("Added the widget.");
    expect(output).not.toContain("@@");
    expect(output).not.toContain("---");
  });
});

describe("extractSpeechSummary", () => {
  it("prefers the wrap-up paragraph", () => {
    const text = sanitizeAssistantText(
      [
        "I started by reading the whole auth module and tracing the token flow.",
        "",
        "I fixed the refresh race and added a regression test. All 42 tests pass now.",
      ].join("\n"),
    );
    const summary = extractSpeechSummary(text);
    expect(summary).toContain("All 42 tests pass");
    expect(summary).not.toContain("started by reading");
  });
});

describe("cleanSpokenLine", () => {
  it("strips markdown and caps words", () => {
    const line = cleanSpokenLine("**Mmm**, `baby` — look at https://x.test/this go", 4);
    expect(line).toBe("Mmm, baby — look…");
  });

  it("adds terminal punctuation", () => {
    expect(cleanSpokenLine("good job baby")).toBe("Good job baby.");
  });
});

describe("truncateWords", () => {
  it("keeps short text and trims long text", () => {
    expect(truncateWords("one two three", 5)).toBe("one two three");
    expect(truncateWords("one two three four", 2)).toBe("one two…");
  });
});
