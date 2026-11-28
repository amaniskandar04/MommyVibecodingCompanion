import type { PresetCategory, TriggerKind } from "./types.js";

export interface VoiceLine {
  id: string;
  category: PresetCategory;
  tags: string[];
  text: string;
  file: string;
  durationSec: number;
}

export interface VoicePack {
  version: number;
  name: string;
  generatedAt: string;
  sampleRate: number;
  channels: number;
  lines: VoiceLine[];
}

const CATEGORY_BY_TRIGGER: Record<TriggerKind, PresetCategory> = {
  "test-pass": "success",
  "build-pass": "success",
  "turn-failed": "comfort",
  "tool-failed": "comfort",
  milestone: "milestone",
  "long-turn": "checkin",
  manual: "flirty",
};

export function categoryForTrigger(trigger: TriggerKind): PresetCategory {
  return CATEGORY_BY_TRIGGER[trigger] ?? "success";
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * Picks a short pack from the pre-rendered voice pack.
 * Mostly from the matching category, plus a flirty line. Naughty lines are
 * opt-in via a low chance and never repeat back-to-back packs.
 */
export class VoicePackSelector {
  private recent: string[] = [];
  private packs = 0;
  private lastNaughtyPack = -100;

  constructor(
    private readonly pack: VoicePack,
    private readonly naughtyChance = 0.15,
    private readonly random: () => number = Math.random,
  ) {}

  select(category: PresetCategory, requestedCount = 3): VoiceLine[] {
    const count = Math.max(1, Math.min(5, Math.floor(requestedCount)));
    const chosen: VoiceLine[] = [];
    const chosenIds = new Set<string>();
    const normal = (line: VoiceLine) => !line.tags.includes("naughty");

    const pick = (pool: VoiceLine[], amount: number) => {
      let candidates = pool.filter((line) => normal(line) && !chosenIds.has(line.id) && !this.recent.includes(line.id));
      if (candidates.length < amount) {
        candidates = pool.filter((line) => normal(line) && !chosenIds.has(line.id));
      }
      if (candidates.length === 0) return;
      for (const line of shuffle(candidates, this.random).slice(0, amount)) {
        chosen.push(line);
        chosenIds.add(line.id);
      }
    };

    const primary = this.pack.lines.filter((line) => line.category === category);
    const flirty = this.pack.lines.filter((line) => line.category === "flirty");

    if (category === "flirty") {
      pick(flirty, count);
    } else {
      const primaryCount = Math.ceil(count / 2);
      pick(primary, primaryCount);
      pick(flirty, count - chosen.length);
      if (chosen.length < count) {
        pick(
          this.pack.lines.filter((line) => line.category === "checkin" || line.category === "success"),
          count - chosen.length,
        );
      }
    }

    if (chosen.length < count) {
      pick(
        this.pack.lines.filter((line) => !line.category || line.category === category),
        count - chosen.length,
      );
    }

    const canNaughty = count >= 2 && this.packs - this.lastNaughtyPack >= 2;
    if (canNaughty && this.random() < this.naughtyChance) {
      const naughty = this.pack.lines.filter(
        (line) => line.tags.includes("naughty") && !chosenIds.has(line.id),
      );
      if (naughty.length > 0) {
        const line = naughty[Math.floor(this.random() * naughty.length)]!;
        // Replace the last pick so the matching-category praise stays first.
        chosen[chosen.length - 1] = line;
        chosenIds.add(line.id);
        this.lastNaughtyPack = this.packs;
      }
    }

    this.packs++;
    for (const line of chosen) {
      this.recent.push(line.id);
    }
    if (this.recent.length > 30) this.recent.splice(0, this.recent.length - 30);

    return chosen;
  }
}
