export type Tone = "doting" | "sweet" | "playful" | "excited";
export type PresetCategory = "success" | "comfort" | "milestone" | "checkin" | "flirty";
export type Engine = "pocket" | "kokoro";

export type TriggerKind =
  | "test-pass"
  | "build-pass"
  | "turn-failed"
  | "tool-failed"
  | "milestone"
  | "long-turn"
  | "manual";

export interface PersonaSettings {
  tone: Tone;
  petName: string;
  /** 1 = sweet, 5 = shameless. Default 4. */
  intensity: number;
  /** Maximum words in a spoken line. */
  maxWords: number;
}

export interface MommySettings {
  enabled: boolean;
  engine: Engine;
  voiceName: string;
  /** Absolute path to the cloned voice WAV. Empty means no reference yet. */
  reference: string;
  kokoroVoice: string;
  speed: number;
  pocketLanguage: string;
  speakWhenUnfocused: boolean;
  persona: PersonaSettings;
  rewrite: {
    enabled: boolean;
    /** "provider/model". Empty means use the session's current model. */
    model: string;
    timeoutMs: number;
  };
  trigger: {
    cooldownSeconds: number;
    notableOnly: boolean;
  };
}

export interface MommyEvent {
  v: 1;
  id: string;
  ts: number;
  sessionID: string;
  directory?: string;
  title?: string;
  trigger: TriggerKind;
  notable: boolean;
  line?: string;
  category?: PresetCategory;
  raw: string;
  reason?: string;
  meta?: {
    durationMs?: number;
    failedTools?: number;
    successfulTools?: number;
    edits?: number;
    commits?: number;
    engine?: Engine;
  };
}

export interface TurnSignals {
  outcome: "succeeded" | "failed" | "interrupted" | "unknown";
  interruptReason?: string;
  failedTools: number;
  successfulTools: number;
  edits: number;
  commits: number;
  testCommand: boolean;
  testPassed: boolean;
  testFailed: boolean;
  buildCommand: boolean;
  buildPassed: boolean;
  buildFailed: boolean;
  durationMs?: number;
  text: string;
}

export interface NotableResult {
  notable: boolean;
  score: number;
  trigger: TriggerKind;
  reasons: string[];
}

export interface RewriteDigest {
  text: string;
  trigger: TriggerKind;
  signals: TurnSignals;
  directory?: string;
  title?: string;
}

export interface RewriteResult {
  notable: boolean;
  line: string;
  reason?: string;
}

export interface VoiceInfo {
  name: string;
  file: string;
  originalPath: string;
  durationSec: number;
  sampleRate: number;
  channels: number;
  createdAt: string;
}
