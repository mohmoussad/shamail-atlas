const DIACRITICS_PATTERN =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08E1]/g;
const TATWEEL_PATTERN = /\u0640/g;

/**
 * Remove Arabic diacritics, Quranic marks and Tatweel.
 * The input is never mutated; a new normalized string is returned.
 */
export function stripArabicMarks(input: string): string {
  return input.replace(DIACRITICS_PATTERN, "").replace(TATWEEL_PATTERN, "");
}

/**
 * Normalize Arabic text for searching and duplicate detection only.
 * Stored Arabic text must always remain untouched.
 */
export function normalizeArabic(input: string): string {
  if (!input) return "";
  return stripArabicMarks(input.normalize("NFC"))
    .replace(/[\u0623\u0625\u0622\u0671]/g, "\u0627")
    .replace(/\u0649/g, "\u064A")
    .replace(/\u0629/g, "\u0647")
    .replace(/\u0624/g, "\u0648")
    .replace(/\u0626/g, "\u064A")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function normalizeForSearch(input: string): string {
  return normalizeArabic(input);
}

export function matchesArabicQuery(haystack: string, query: string): boolean {
  const normalizedQuery = normalizeForSearch(query);
  if (!normalizedQuery) return true;
  return normalizeForSearch(haystack).includes(normalizedQuery);
}

/** Levenshtein distance using two rows, suitable for short Arabic names. */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  let current = new Array<number>(b.length + 1);

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1] + 1,
        previous[j] + 1,
        previous[j - 1] + cost,
      );
    }
    [previous, current] = [current, previous];
  }

  return previous[b.length];
}

/** Similarity score between 0 and 1 after Arabic normalization. */
export function similarityScore(a: string, b: string): number {
  const first = normalizeArabic(a);
  const second = normalizeArabic(b);
  if (!first || !second) return 0;
  if (first === second) return 1;
  const distance = levenshteinDistance(first, second);
  return 1 - distance / Math.max(first.length, second.length);
}
