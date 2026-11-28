const CODE_FENCE = /```[\s\S]*?```|~~~[\s\S]*?~~~/g;
const INLINE_CODE = /`[^`\n]*`/g;
const HTML_TAG = /<[^>\n]{1,120}>/g;
const IMAGE = /!\[([^\]]*)\]\([^)]*\)/g;
const LINK = /\[([^\]]+)\]\([^)]*\)/g;
const URL = /\bhttps?:\/\/\S+/gi;
const WINDOWS_PATH = /\b[A-Za-z]:\\(?:[^\s"'<>|]+)/g;
const POSIX_PATH = /(?:^|\s)(?:\.{0,2}\/)[^\s"'<>|]+/g;
const FILE_NAME =
  /\b[\w.-]+\.(?:ts|tsx|js|jsx|mjs|cjs|json|jsonc|md|mdx|css|scss|sass|less|html|py|go|rs|java|kt|kts|swift|rb|php|sh|ps1|bat|yml|yaml|toml|lock|sql|png|jpe?g|gif|svg|webp|wav|mp3|mp4|mov|pdf)\b(?::\d+(?::\d+)?)?/gi;
const TABLE_SEPARATOR = /^\s*\|?[\s:|-]{3,}\|?\s*$/gm;
const DIFF_LINE = /^\s*(?:diff --git|index [0-9a-f]+\.\.|@@|\+\+\+|---)(?:[ \t].*)?$/gm;
const EMOJI = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;

export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function truncateWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return text.trim();
  const cut = words.slice(0, maxWords).join(" ");
  return `${cut.replace(/[.,;:!?…]+$/, "")}…`;
}

function looksLikeCode(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  if (trimmed.length > 400) return false;
  if (/^(?:const|let|var|function|class|import|export|return|if|for|while|try|catch|switch|case|async|await)\b/.test(trimmed)) {
    return true;
  }
  const symbols = (trimmed.match(/[{}()[\]<>;=]/g) ?? []).length;
  return trimmed.length > 12 && symbols / trimmed.length > 0.18;
}

function dedupeBlankLines(text: string): string {
  return text
    .replace(/[ \t]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Turn a markdown-ish assistant message into plain prose that is safe to send
 * to a rewrite model and to read aloud.
 */
export function sanitizeAssistantText(input: string, maxChars = 4000): string {
  let text = String(input ?? "").replace(/\r\n/g, "\n").replace(/\t/g, " ");

  text = text.replace(CODE_FENCE, " ");
  text = text.replace(INLINE_CODE, " ");
  text = text.replace(HTML_TAG, " ");
  text = text.replace(IMAGE, "$1");
  text = text.replace(LINK, "$1");
  text = text.replace(URL, " ");
  text = text.replace(DIFF_LINE, " ");
  text = text.replace(WINDOWS_PATH, " ");
  text = text.replace(POSIX_PATH, " ");
  text = text.replace(FILE_NAME, " ");
  text = text.replace(TABLE_SEPARATOR, " ");
  text = text.replace(/^\s*\|(.*)\|\s*$/gm, (_match, inner: string) => ` ${inner.replace(/\|/g, " ")} `);
  text = text.replace(/^\s{0,3}#{1,6}\s+/gm, "");
  text = text.replace(/^\s*>\s?/gm, "");
  text = text.replace(/^\s*[-*+]\s+/gm, "");
  text = text.replace(/^\s*\d+[.)]\s+/gm, "");
  text = text.replace(/^\s*[$>]\s+/gm, "");
  text = text.replace(/[*_~]{1,3}/g, "");
  text = text.replace(EMOJI, "");

  text = text
    .split("\n")
    .filter((line) => !looksLikeCode(line))
    .join("\n");

  text = dedupeBlankLines(text);
  return text.slice(0, maxChars).trim();
}

function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => countWords(sentence) >= 3);
}

/**
 * Pick the most useful paragraph/sentence for a short spoken summary.
 * Coding agents usually end with "I fixed X. Tests pass." which is exactly
 * what we want, not the long walkthrough above it.
 */
export function extractSpeechSummary(sanitized: string, maxChars = 420): string {
  const paragraphs = sanitized
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph.length >= 20);

  if (paragraphs.length === 0) {
    return sanitized.slice(0, maxChars).trim();
  }

  const outcomeWords =
    /\b(done|fixed|added|updated|removed|created|implemented|completed|pass(?:ed|ing)?|fail(?:ed|ing)?|error|success(?:ful)?|ready|works?|tests?|build|deploy(?:ed)?|commit(?:ted)?)\b/i;

  let best = paragraphs[paragraphs.length - 1]!;
  let bestScore = -Infinity;
  for (let index = 0; index < paragraphs.length; index++) {
    const paragraph = paragraphs[index]!;
    let score = 0;
    if (outcomeWords.test(paragraph)) score += 3;
    if (/\b(I|I've|I'm|we|we've|you|your)\b/.test(paragraph)) score += 1;
    if (paragraph.length > 700) score -= 2;
    if (index === paragraphs.length - 1) score += 1;
    if (score >= bestScore) {
      best = paragraph;
      bestScore = score;
    }
  }

  const sentences = splitSentences(best);
  if (sentences.length === 0) {
    return best.slice(0, maxChars).trim();
  }

  let summary = sentences.slice(0, 2).join(" ");
  if (countWords(summary) > 60) {
    summary = truncateWords(summary, 60);
  }
  return summary.slice(0, maxChars).trim();
}

/** Make an arbitrary line safe to hand to a TTS engine. */
export function cleanSpokenLine(input: string, maxWords = 25): string {
  let line = String(input ?? "")
    .replace(CODE_FENCE, " ")
    .replace(/`/g, "")
    .replace(URL, " ")
    .replace(EMOJI, " ")
    .replace(/[*_~#`]/g, "")
    .replace(/^\s*(?:mommy|assistant)\s*(?:says)?\s*:\s*/i, "")
    .replace(/^[\s"'“”]+|[\s"'“”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  line = truncateWords(line, maxWords).trim();
  if (!line) return "";
  line = line.charAt(0).toUpperCase() + line.slice(1);
  if (!/[.!?…]$/.test(line)) line += ".";
  return line;
}
