import type { MommySettings, Tone, TriggerKind } from "./types.js";

const EXCITED: Record<string, string[]> = {
  "test-pass": [
    "Mmm, all green, {pet}. Every single one. You're making me so proud.",
    "Look at those tests pass, {pet}. Look at you go.",
    "Clean run, {pet}. I knew you had it in you.",
  ],
  "build-pass": [
    "Build's green, {pet}. Nice and clean, just how I like it.",
    "It compiled, {pet}. No drama. That's my clever thing.",
  ],
  "turn-failed": [
    "Aw, {pet}, that one fought back. Come here. Breathe. We'll try again together.",
    "Hey, eyes on me, {pet}. It's just a failed run. You're not. One more time.",
    "Okay, {pet}, shake it off. We've got one clear thing to fix. I'll be right here.",
  ],
  "tool-failed": [
    "Oof, {pet}. That tool bit back. Come here, let's look at it together.",
    "Not the result we wanted, {pet}. Breathe. We'll make it behave.",
  ],
  milestone: [
    "There it is, {pet}. You actually did it. Come take a little break with me.",
    "Mmm, look at you, {pet}. That's my clever little thing.",
    "You've been busy, {pet}. I noticed. I always notice.",
  ],
  "long-turn": [
    "You've been at this for a while, {pet}. Stretch. Drink some water. I'll wait right here.",
    "Long one, {pet}. You're doing so good. Take a breath for me.",
  ],
  manual: ["Hey you, {pet}. Just wanted to tell you you're doing good."],
};

const SWEET: Record<string, string[]> = {
  "test-pass": [
    "All the tests passed, {pet}. I'm so proud of you.",
    "Every test is green, {pet}. You worked so hard for that.",
  ],
  "build-pass": ["The build is clean, {pet}. That's a lovely thing to see."],
  "turn-failed": [
    "It's okay, {pet}. The tests didn't pass this time. Take a breath, and we'll try again together.",
    "Come here, {pet}. That was a hard one. You're still doing beautifully.",
  ],
  "tool-failed": ["Something went wrong, {pet}. It's okay. We'll fix it together."],
  milestone: ["Look how far you've come, {pet}. I'm so proud of you."],
  "long-turn": ["You've been working so hard, {pet}. Rest your eyes for a minute."],
  manual: ["You're doing good, {pet}. I'm right here."],
};

const PLAYFUL: Record<string, string[]> = {
  "test-pass": [
    "Well, well, {pet}. All green. Showing off, are we?",
    "Every test passed. Every single one. You're such a little show-off, {pet}.",
  ],
  "build-pass": ["Look at that build go, {pet}. Suspiciously competent of you."],
  "turn-failed": [
    "Aww, the tests are being difficult today, {pet}. Come here. We'll make them regret it.",
    "Well that didn't work, {pet}. Don't make that face at me. We'll get it.",
  ],
  "tool-failed": ["The tool was rude, {pet}. Very rude. Let's try again."],
  milestone: ["Oh, look at you, {pet}. Big shot over here.", "Well hello, {pet}. Aren't you pleased with yourself?"],
  "long-turn": ["Still going, {pet}? My stubborn little thing. Take a break before I make you."],
  manual: ["Hey, trouble. Just checking on you."],
};

const DOTING: Record<string, string[]> = {
  "test-pass": [
    "Mm... all green, good boy. Every single one. Mommy is so proud of you.",
    "Heh... look at that. All of them, green. That's my good boy. Mommy's so proud.",
    "Mmm... you did so well, baby. Mommy's proud of her good boy.",
  ],
  "build-pass": [
    "Mm... clean build, good boy. Mommy knew you had it in you.",
    "Heh... all clean. Such a good boy for Mommy.",
  ],
  "turn-failed": [
    "Hey, hey... come here, good boy. That one was a pain, not you. Mommy's got you. Breathe, and we'll go again.",
    "Mm... it's okay, baby. You didn't do anything wrong. Mommy's right here. One more try, good boy.",
    "Come here, sweetheart. That was a hard one. Mommy's so proud of you for trying. We'll fix it together.",
  ],
  "tool-failed": [
    "Oof... come here, good boy. That tool was misbehaving. Mommy's got you.",
    "Mm... it's okay, baby. Mommy will make it behave. Good boy for telling me.",
  ],
  milestone: [
    "Heh... you actually did it. Such a good boy for Mommy. Come here, let me spoil you for a minute.",
    "There it is. Mommy knew you could. Come here, good boy.",
    "Mmm... look at you. Mommy's so proud. You've earned a little spoiling.",
  ],
  "long-turn": [
    "Mm... you've been at this a while, baby. Drink some water for Mommy. Good boy.",
    "Hey... come here, good boy. You've done enough for a minute. Mommy will wait.",
  ],
  manual: ["Hey you. Mommy's right here. Such a good boy."],
};

function tableFor(tone: Tone): Record<string, string[]> {
  if (tone === "doting") return DOTING;
  if (tone === "sweet") return SWEET;
  if (tone === "playful") return PLAYFUL;
  return EXCITED;
}

const DOTING_DETAIL: Record<string, string[]> = {
  "test-pass": [
    "Mm... {detail}, good boy. Mommy is so proud of you.",
    "Heh... {detail}. That's my good boy. Mommy's so proud.",
    "Mmm... {detail}, good boy. Mommy noticed.",
  ],
  "build-pass": ["Mm... {detail}, good boy. Clean and perfect for Mommy."],
  "turn-failed": [
    "Hey, hey... {detail}, baby. That's not you. Mommy's got you.",
    "Mm... {detail}. Come here, good boy. Mommy's got you. We'll go again.",
  ],
  "tool-failed": ["Oof... {detail}, good boy. Mommy's got you."],
  milestone: [
    "Heh... {detail}, good boy. Come here, let Mommy spoil you.",
    "There it is: {detail}. Mommy's so proud of her good boy.",
  ],
  "long-turn": ["Mm... {detail}. Drink some water for Mommy, good boy."],
  manual: ["Hey you. {detail}. Mommy's right here, good boy."],
};

const DETAIL_LINES: Record<string, string[]> = {
  "test-pass": [
    "Mmm, {detail}, {pet}. Don't think I didn't notice.",
    "{detail}, {pet}. Look at you go.",
    "All that work, {pet}: {detail}. I'm so proud.",
  ],
  "build-pass": ["{detail}, {pet}. Nice and clean.", "Look at that, {pet}: {detail}."],
  "turn-failed": [
    "Aw, {pet}. {detail}. Come here. We'll fix it together.",
    "Hey, eyes on me, {pet}. {detail}. One more time.",
  ],
  "tool-failed": ["Oof, {pet}. {detail}. Come here, let's look at it together."],
  milestone: [
    "{detail}, {pet}. Look at you go.",
    "There it is, {pet}: {detail}. Come take a little break with me.",
  ],
  "long-turn": ["You've been at this for a while, {pet}. {detail}. Stretch for me."],
  manual: ["Hey you, {pet}. {detail}."],
};

/** Pull one short, speakable fact out of the agent's wrap-up. */
export function extractDetail(text: string): string | undefined {
  const clean = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!clean) return undefined;

  const allTests = clean.match(
    /\ball\s+(\d+)\s+tests\b[^.!?]{0,60}?\b(?:succeed(?:ed)?|pass(?:ed|ing)?|green)\b/i,
  );
  if (allTests) return `all ${allTests[1]} tests passing`;

  const testCount = clean.match(/(?:all\s+)?(\d+)\s+tests?\s+(?:pass|passed|passing|succeed(?:ed)?)/i);
  if (testCount) return `all ${testCount[1]} tests passing`;
  if (/\ball tests? (?:pass|passed|passing)\b/i.test(clean)) return "all tests passing";
  if (/\ball green\b/i.test(clean)) return "all green";

  const failingCount = clean.match(/\b(\d+)\s+(?:tests?\s+)?failing\b/i);
  if (failingCount) return `${failingCount[1]} tests failing`;
  const failingThing = clean.match(/\b(?:the\s+)?([\w .-]{3,40}?)\s+(?:is|are)\s+failing\b/i);
  if (failingThing) return `${failingThing[1]} failing`;

  const fixed = clean.match(
    /\b(?:I|we)\s+(?:just\s+)?(?:fixed|resolved|patched)\s+(.{3,60}?)(?=[.,;]|\s+and\s+|$)/i,
  );
  if (fixed) return `fixed ${fixed[1]}`;

  const added = clean.match(
    /\b(?:I|we)\s+(?:just\s+)?(?:added|implemented|created|updated|removed|refactored)\s+(.{3,60}?)(?=[.,;]|\s+and\s+|$)/i,
  );
  if (added) {
    const verb = added[0].trim().split(/\s+/).find((word) => /^(?:added|implemented|created|updated|removed|refactored)$/i.test(word));
    return `${verb ?? "added"} ${added[1]}`;
  }

  if (/\bbuild\s+(?:succeeded|passed|is green)\b/i.test(clean)) return "a clean build";
  if (/\bbuild\s+failed\b/i.test(clean)) return "the build is fighting us";

  const pluralCount = clean.match(/\b(\d+)\s+tests\b/i);
  if (pluralCount && /\b(?:pass(?:ed|ing)?|succeed(?:ed)?|green)\b/i.test(clean)) {
    return `all ${pluralCount[1]} tests passing`;
  }

  const sentence = clean
    .split(/(?<=[.!?])\s+/)
    .find((part) => /\b(done|fixed|added|implemented|tests?|build|pass|fail|error|commit|green)\b/i.test(part));
  if (!sentence) return undefined;

  const trimmed = sentence.replace(/[.!?]+$/, "").trim();
  const words = trimmed.split(/\s+/);
  return words.length > 12 ? words.slice(0, 12).join(" ") : trimmed;
}

export function pickDetailTemplate(
  settings: MommySettings,
  trigger: TriggerKind,
  detail: string,
  seed = "",
): string | undefined {
  const table = settings.persona.tone === "doting" ? DOTING_DETAIL : DETAIL_LINES;
  const lines = table[trigger] ?? table.milestone;
  if (!lines) return undefined;
  const line = lines[hash(seed || detail) % lines.length]!;
  return line.replaceAll("{detail}", detail).replaceAll("{pet}", settings.persona.petName);
}

function hash(seed: string): number {
  let value = 0;
  for (let index = 0; index < seed.length; index++) {
    value = (value * 31 + seed.charCodeAt(index)) >>> 0;
  }
  return value;
}

export function pickTemplate(settings: MommySettings, trigger: TriggerKind, seed = ""): string {
  const table = tableFor(settings.persona.tone);
  const key = table[trigger] ? trigger : trigger === "tool-failed" ? "turn-failed" : "milestone";
  const variants = table[key] ?? table.milestone ?? EXCITED.milestone!;
  const variant = variants[hash(seed || trigger) % variants.length]!;
  return variant.replaceAll("{pet}", settings.persona.petName);
}
