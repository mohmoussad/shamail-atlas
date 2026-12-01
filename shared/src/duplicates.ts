import { normalizeArabic, similarityScore } from "./arabic.js";
import type { DuplicateGroup, DuplicateReport, Narrator } from "./types.js";

const FUZZY_THRESHOLD = 0.9;
const FUZZY_LIMIT = 1500;

/**
 * Produces warnings only. Narrator identities are never merged automatically.
 * Shared by the admin API and the static public provider so both report the
 * same groups for the same records.
 */
export function findDuplicateNarratorGroups(
  narrators: Narrator[],
): DuplicateGroup[] {
  const parent = narrators.map((_, index) => index);
  const reasons = new Map<number, Set<string>>();
  const keys = new Map<string, number[]>();

  const find = (index: number): number => {
    let root = index;
    while (parent[root] !== root) {
      parent[root] = parent[parent[root]];
      root = parent[root];
    }
    return root;
  };

  const union = (first: number, second: number, reason: string): void => {
    const firstRoot = find(first);
    const secondRoot = find(second);
    if (firstRoot === secondRoot) {
      reasons.get(firstRoot)?.add(reason);
      return;
    }
    parent[secondRoot] = firstRoot;
    const mergedReasons = new Set([
      ...(reasons.get(firstRoot) ?? []),
      ...(reasons.get(secondRoot) ?? []),
      reason,
    ]);
    reasons.set(firstRoot, mergedReasons);
  };

  const addKey = (key: string, index: number): void => {
    if (!key) return;
    const existing = keys.get(key);
    if (existing) {
      existing.push(index);
    } else {
      keys.set(key, [index]);
    }
  };

  narrators.forEach((narrator, index) => {
    const nameKey = normalizeArabic(narrator.name);
    const fullNameKey = normalizeArabic(narrator.fullName);
    if (nameKey.length >= 5) addKey(`name:${nameKey}`, index);
    if (fullNameKey) addKey(`fullname:${fullNameKey}`, index);
    narrator.aliases.forEach((alias) => {
      const aliasKey = normalizeArabic(alias);
      if (aliasKey.length >= 3) addKey(`alias:${aliasKey}`, index);
    });
  });

  for (const [key, indexes] of keys) {
    if (indexes.length < 2) continue;
    const reason = key.startsWith("alias:")
      ? "اسم أو كنية مشتركة بعد التطبيع"
      : "اسم متطابق بعد التطبيع";
    for (let index = 1; index < indexes.length; index += 1) {
      union(indexes[0], indexes[index], reason);
    }
  }

  if (narrators.length <= FUZZY_LIMIT) {
    for (let first = 0; first < narrators.length; first += 1) {
      for (let second = first + 1; second < narrators.length; second += 1) {
        if (find(first) === find(second)) continue;
        const firstNarrator = narrators[first];
        const secondNarrator = narrators[second];
        const candidates: Array<[string, string]> = [];
        if (firstNarrator.fullName && secondNarrator.fullName) {
          candidates.push([firstNarrator.fullName, secondNarrator.fullName]);
        }
        if (firstNarrator.name.length >= 5 && secondNarrator.name.length >= 5) {
          candidates.push([firstNarrator.name, secondNarrator.name]);
        }
        if (
          candidates.some(
            ([left, right]) => similarityScore(left, right) >= FUZZY_THRESHOLD,
          )
        ) {
          union(first, second, "تشابه كبير في الكتابة");
        }
      }
    }
  }

  const groups = new Map<number, number[]>();
  narrators.forEach((_, index) => {
    const root = find(index);
    const group = groups.get(root);
    if (group) group.push(index);
    else groups.set(root, [index]);
  });

  const result: DuplicateGroup[] = [];
  for (const [root, indexes] of groups) {
    if (indexes.length < 2) continue;
    const groupReasons = [...(reasons.get(root) ?? new Set<string>())];
    result.push({
      key: `dup-${root}`,
      reasons: groupReasons.length > 0 ? groupReasons : ["تشابه محتمل"],
      narrators: indexes.map((index) => narrators[index]),
    });
  }

  return result.sort((a, b) =>
    (a.narrators[0]?.name ?? "").localeCompare(
      b.narrators[0]?.name ?? "",
      "ar",
    ),
  );
}

export function duplicateReport(narrators: Narrator[]): DuplicateReport {
  return { groups: findDuplicateNarratorGroups(narrators) };
}
