import {
  normalizeArabic,
  similarityScore,
  type DuplicateGroup,
  type Narrator,
  type NarratorInput,
  type NarratorUpdateInput,
} from "@shamail/shared";
import type { DataStore } from "../store/jsonStore.js";
import { ConflictError, NotFoundError } from "../lib/errors.js";
import { generateId } from "./ids.js";

export async function listNarrators(store: DataStore): Promise<Narrator[]> {
  return store.readCollection("narrators");
}

export async function getNarrator(store: DataStore, id: string): Promise<Narrator> {
  const narrators = await store.readCollection("narrators");
  const narrator = narrators.find((item) => item.id === id);
  if (!narrator) {
    throw new NotFoundError("الراوي غير موجود.");
  }
  return narrator;
}

export async function createNarrator(
  store: DataStore,
  input: NarratorInput,
): Promise<Narrator> {
  return store.runExclusive(async () => {
    const narrators = await store.readCollection("narrators");
    const narrator: Narrator = {
      id: generateId("n", narrators.map((item) => item.id)),
      name: input.name.trim(),
      fullName: input.fullName?.trim() ?? "",
      aliases: input.aliases ?? [],
      generation: input.generation ?? "unknown",
      tabaqa: input.tabaqa ?? null,
      birthYear: input.birthYear ?? null,
      deathYear: input.deathYear ?? null,
      birthPlace: input.birthPlace?.trim() || null,
      residence: input.residence ?? [],
      biography: input.biography ?? "",
      references: input.references ?? [],
      notes: input.notes ?? "",
    };

    narrators.push(narrator);
    await store.writeCollection("narrators", narrators);
    return narrator;
  });
}

export async function updateNarrator(
  store: DataStore,
  id: string,
  input: NarratorUpdateInput,
): Promise<Narrator> {
  return store.runExclusive(async () => {
    const narrators = await store.readCollection("narrators");
    const index = narrators.findIndex((item) => item.id === id);
    if (index < 0) {
      throw new NotFoundError("الراوي غير موجود.");
    }

    const existing = narrators[index];
    const updated: Narrator = {
      ...existing,
      ...input,
      name: input.name?.trim() ?? existing.name,
      fullName: input.fullName?.trim() ?? existing.fullName,
      birthPlace:
        input.birthPlace === undefined
          ? existing.birthPlace
          : input.birthPlace?.trim() || null,
    };

    narrators[index] = updated;
    await store.writeCollection("narrators", narrators);
    return updated;
  });
}

export async function deleteNarrator(
  store: DataStore,
  id: string,
): Promise<void> {
  await store.runExclusive(async () => {
    const [narrators, hadiths] = await Promise.all([
      store.readCollection("narrators"),
      store.readCollection("hadiths"),
    ]);

    if (!narrators.some((item) => item.id === id)) {
      throw new NotFoundError("الراوي غير موجود.");
    }

    const references = hadiths.filter((hadith) =>
      hadith.isnads.some((isnad) => isnad.narrators.includes(id)),
    );
    if (references.length > 0) {
      throw new ConflictError(
        "NARRATOR_IN_USE",
        `لا يمكن حذف الراوي لأنه مذكور في ${references.length} حديثًا. احذف الإسناد أو استبدل الراوي أولًا.`,
        { hadithIds: references.map((hadith) => hadith.id) },
      );
    }

    await store.writeCollection(
      "narrators",
      narrators.filter((item) => item.id !== id),
    );
  });
}

const FUZZY_THRESHOLD = 0.9;

/**
 * Produces warnings only. Narrator identities are never merged automatically.
 */
export function findDuplicateNarratorGroups(narrators: Narrator[]): DuplicateGroup[] {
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

  if (narrators.length <= 1500) {
    for (let first = 0; first < narrators.length; first += 1) {
      for (let second = first + 1; second < narrators.length; second += 1) {
        if (find(first) === find(second)) continue;
        const firstNarrator = narrators[first];
        const secondNarrator = narrators[second];
        const candidates: Array<[string, string]> = [];
        if (firstNarrator.fullName && secondNarrator.fullName) {
          candidates.push([firstNarrator.fullName, secondNarrator.fullName]);
        }
        if (
          firstNarrator.name.length >= 5 &&
          secondNarrator.name.length >= 5
        ) {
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
    (a.narrators[0]?.name ?? "").localeCompare(b.narrators[0]?.name ?? "", "ar"),
  );
}

export function duplicateReport(narrators: Narrator[]) {
  return { groups: findDuplicateNarratorGroups(narrators) };
}
