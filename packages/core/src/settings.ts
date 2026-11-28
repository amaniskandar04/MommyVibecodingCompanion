import type { MommySettings, Tone } from "./types.js";

const TONES: Tone[] = ["doting", "sweet", "playful", "excited"];

export const DEFAULT_SETTINGS: MommySettings = {
  enabled: true,
  engine: "pocket",
  voiceName: "pocket",
  reference: "",
  kokoroVoice: "af_nicole",
  speed: 1.0,
  pocketLanguage: "english_2026-04",
  speakWhenUnfocused: true,
  persona: {
    tone: "doting",
    petName: "baby",
    intensity: 4,
    maxWords: 25,
  },
  rewrite: {
    enabled: true,
    model: "",
    timeoutMs: 6000,
  },
  trigger: {
    cooldownSeconds: 180,
    notableOnly: true,
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function asString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function asBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

function asNumber(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

/**
 * Merge a partial settings object (from disk or VS Code) over the defaults.
 * Never throws: a corrupt settings file should not break the bridge or the UI.
 */
export function mergeSettings(input: unknown): MommySettings {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, any>;
  const persona = (raw.persona && typeof raw.persona === "object" ? raw.persona : {}) as Record<string, any>;
  const rewrite = (raw.rewrite && typeof raw.rewrite === "object" ? raw.rewrite : {}) as Record<string, any>;
  const trigger = (raw.trigger && typeof raw.trigger === "object" ? raw.trigger : {}) as Record<string, any>;

  const tone = TONES.includes(persona.tone) ? (persona.tone as Tone) : DEFAULT_SETTINGS.persona.tone;
  // Pocket TTS only.
  const engine = "pocket";
  const kokoroVoice = "af_nicole";

  return {
    enabled: asBoolean(raw.enabled, DEFAULT_SETTINGS.enabled),
    engine,
    voiceName: asString(raw.voiceName, DEFAULT_SETTINGS.voiceName),
    reference: typeof raw.reference === "string" ? raw.reference : "",
    kokoroVoice,
    speed: clamp(asNumber(raw.speed, DEFAULT_SETTINGS.speed), 0.7, 1.15),
    pocketLanguage: asString(raw.pocketLanguage, DEFAULT_SETTINGS.pocketLanguage),
    speakWhenUnfocused: asBoolean(raw.speakWhenUnfocused, DEFAULT_SETTINGS.speakWhenUnfocused),
    persona: {
      tone,
      petName: asString(persona.petName, DEFAULT_SETTINGS.persona.petName).slice(0, 24),
      intensity: clamp(asNumber(persona.intensity, DEFAULT_SETTINGS.persona.intensity), 1, 5),
      maxWords: clamp(asNumber(persona.maxWords, DEFAULT_SETTINGS.persona.maxWords), 8, 60),
    },
    rewrite: {
      enabled: asBoolean(rewrite.enabled, DEFAULT_SETTINGS.rewrite.enabled),
      model: typeof rewrite.model === "string" ? rewrite.model : "",
      timeoutMs: clamp(asNumber(rewrite.timeoutMs, DEFAULT_SETTINGS.rewrite.timeoutMs), 1500, 20000),
    },
    trigger: {
      cooldownSeconds: clamp(
        asNumber(trigger.cooldownSeconds, DEFAULT_SETTINGS.trigger.cooldownSeconds),
        15,
        3600,
      ),
      notableOnly: asBoolean(trigger.notableOnly, DEFAULT_SETTINGS.trigger.notableOnly),
    },
  };
}
