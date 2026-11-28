import { describe, expect, it } from "vitest";
import { VoicePackSelector, categoryForTrigger, type VoicePack } from "../src/voicepack.js";

function line(id: string, category: VoicePack["lines"][number]["category"], tags: string[] = []) {
  return {
    id,
    category,
    tags,
    text: `${id} line`,
    file: `${id}.wav`,
    durationSec: 5,
  };
}

function pack(): VoicePack {
  return {
    version: 1,
    name: "test",
    generatedAt: new Date(0).toISOString(),
    sampleRate: 24000,
    channels: 1,
    lines: [
      ...Array.from({ length: 8 }, (_, index) => line(`S${index}`, "success")),
      ...Array.from({ length: 8 }, (_, index) => line(`F${index}`, "flirty")),
      line("N1", "flirty", ["naughty"]),
      line("N2", "checkin", ["naughty"]),
      ...[...Array(8)].map((_, index) => line(`K${index}`, "checkin")),
      ...[...Array(8)].map((_, index) => line(`M${index}`, "milestone")),
    ],
  };
}

describe("categoryForTrigger", () => {
  it("maps outcomes", () => {
    expect(categoryForTrigger("test-pass")).toBe("success");
    expect(categoryForTrigger("turn-failed")).toBe("comfort");
    expect(categoryForTrigger("milestone")).toBe("milestone");
    expect(categoryForTrigger("long-turn")).toBe("checkin");
  });
});

describe("VoicePackSelector", () => {
  it("mixes matching lines with flirty lines", () => {
    const selector = new VoicePackSelector(pack(), 0);
    const selected = selector.select("success", 3);
    expect(selected).toHaveLength(3);
    expect(selected.filter((item) => item.category === "success").length).toBe(2);
    expect(selected.filter((item) => item.category === "flirty").length).toBe(1);
    expect(new Set(selected.map((item) => item.id)).size).toBe(3);
  });

  it("keeps naughty lines rare unless the chance is high", () => {
    const selector = new VoicePackSelector(pack(), 1);
    selector.select("success", 3);
    selector.select("success", 3);
    const selected = selector.select("success", 3);
    expect(selected.some((item) => item.tags.includes("naughty"))).toBe(true);
  });

  it("does not repeat the same line inside one pack", () => {
    const selector = new VoicePackSelector(pack(), 0);
    for (let index = 0; index < 10; index++) {
      const selected = selector.select("success", 3);
      expect(new Set(selected.map((item) => item.id)).size).toBe(3);
    }
  });
});
