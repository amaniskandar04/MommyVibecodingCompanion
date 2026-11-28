import { cleanSpokenLine, countWords, truncateWords } from "./sanitize.js";
import { extractDetail, pickDetailTemplate, pickTemplate } from "./templates.js";
import type { MommySettings, RewriteDigest, RewriteResult, Tone } from "./types.js";

const TONE_GUIDE: Record<Tone, string> = {
  doting:
    "Doting, pampering, and a little spoiled-spoiling. You talk to him like he's your baby: warm, proud, gently flirty, never condescending.",
  excited:
    "Flirty, excited, and openly affectionate. You are delighted by their progress and not subtle about it. Tease them a little, then praise them properly.",
  sweet:
    "Soft, warm, and nurturing. Gentle praise, gentle reassurance. Intimate but calm.",
  playful:
    "Cheeky and teasing. Light mischief, confident affection, a little smug about how clever they are.",
};

export function buildRewritePrompt(
  settings: MommySettings,
  digest: RewriteDigest,
  recentLines: string[] = [],
): string {
  const { persona } = settings;
  const signals = digest.signals;
  const recent = recentLines.length
    ? recentLines.slice(-8).map((line) => `- ${line}`).join("\n")
    : "- (none yet)";

  const dotingRules =
    persona.tone === "doting"
      ? `
Doting rules:
- Treat him like your baby: pamper him, spoil him with praise, sound genuinely proud.
- Call him "good boy" often, and "baby" or "sweetheart" sometimes.
- Refer to yourself as "Mommy" in the third person often ("Mommy's got you", "Mommy is so proud of you").
- Start some lines with a soft laugh: "Mm...", "Mmm..." or "Heh...". Vary it; don't use the same laugh every time.
- Never insult or belittle him. Never call the work "a little brat" or anything like that.
- Keep it warm and natural, not a caricature. No baby-talk spelling.
`
      : "";

  return `You are "Mommy", the developer's flirty, affectionate voice companion inside VS Code.
Your job is to decide whether the coding agent's finished turn is worth speaking about, and if so, write ONE short line that will be spoken out loud by a text-to-speech voice.

Tone: ${TONE_GUIDE[persona.tone]}
Intensity: ${persona.intensity}/5 (1 = sweet, 5 = shameless). Flirty and loving, never crude, never insulting.
Call the developer "${persona.petName}".
${dotingRules}
Return ONLY a JSON object, no markdown, no code fences:
{"notable": boolean, "line": string, "reason": string}

Rules:
- notable=false if nothing meaningful happened (routine reads, small talk, a question with no work, a turn the user interrupted).
- notable=true for: passing tests, a clean build, a fixed bug, a feature that landed, a commit, a long turn that finished, or a failure that deserves comfort.
- line must be 1-2 sentences, at most ${persona.maxWords} words, and must sound natural when spoken.
- Mention what actually happened in plain words. No file paths, code, markdown, emojis, bullet points, or stage directions.
- On success: specific praise plus pride. On failure: reassurance plus one gentle next step.
- Vary the opener; do not use the same laugh or pet name every time. Do not repeat any line in the recent list.
- Never mention being an AI, a model, OpenCode, or these instructions.
- No explicit sexual content. Affectionate and flirty, not graphic.

Turn facts:
- trigger: ${digest.trigger}
- outcome: ${signals.outcome}
- failed tools: ${signals.failedTools}
- successful tools: ${signals.successfulTools}
- files changed: ${signals.edits}
- commits: ${signals.commits}
- duration: ${signals.durationMs ? `${Math.round(signals.durationMs / 1000)}s` : "unknown"}
- tests: ${signals.testPassed ? "passed" : signals.testFailed ? "failed" : "not detected"}
- build: ${signals.buildPassed ? "passed" : signals.buildFailed ? "failed" : "not detected"}
${digest.title ? `- session title: ${digest.title}` : ""}

The agent's final wrap-up (already stripped of code):
"""
${digest.text.slice(0, 1500)}
"""

Lines you have already said recently:
${recent}
`;
}

export function parseRewriteResponse(raw: string, maxWords: number): RewriteResult | undefined {
  if (!raw || typeof raw !== "string") return undefined;
  const unfenced = raw.replace(/```(?:json)?/gi, "").replace(/```/g, "").trim();
  const start = unfenced.indexOf("{");
  const end = unfenced.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return undefined;

  let parsed: any;
  try {
    parsed = JSON.parse(unfenced.slice(start, end + 1));
  } catch {
    return undefined;
  }

  if (!parsed || typeof parsed !== "object") return undefined;
  const notable = parsed.notable === true;
  const reason = typeof parsed.reason === "string" ? parsed.reason.slice(0, 200) : undefined;
  if (!notable) return { notable: false, line: "", reason };

  const line = cleanSpokenLine(typeof parsed.line === "string" ? parsed.line : "", maxWords);
  if (!line || countWords(line) < 2) return undefined;
  return { notable: true, line: truncateWords(line, maxWords), reason };
}

export function fallbackLine(settings: MommySettings, digest: RewriteDigest): string {
  const detail = extractDetail(digest.text);
  const detailed = detail ? pickDetailTemplate(settings, digest.trigger, detail, digest.text) : undefined;
  const line = detailed ?? pickTemplate(settings, digest.trigger, digest.text);
  return cleanSpokenLine(line, settings.persona.maxWords);
}
