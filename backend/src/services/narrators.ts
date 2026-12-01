import {
  duplicateReport,
  findDuplicateNarratorGroups,
  type Narrator,
  type NarratorInput,
  type NarratorUpdateInput,
} from "@shamail/shared";
import type { DataStore } from "../store/jsonStore.js";
import { ConflictError, NotFoundError } from "../lib/errors.js";
import { generateId } from "./ids.js";

export { duplicateReport, findDuplicateNarratorGroups };

export async function listNarrators(store: DataStore): Promise<Narrator[]> {
  return store.readCollection("narrators");
}

export async function getNarrator(store: DataStore, id: string): Promise<Narrator> {
  const narrators = await store.readCollection("narrators");
  const narrator = narrators.find((item) => item.id === id);
  if (!narrator) {
    throw new NotFoundError("Ø§Ù„Ø±Ø§ÙˆÙŠ ØºÙŠØ± Ù…ÙˆØ¬ÙˆØ¯.");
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
      throw new NotFoundError("Ø§Ù„Ø±Ø§ÙˆÙŠ ØºÙŠØ± Ù…ÙˆØ¬ÙˆØ¯.");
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
      throw new NotFoundError("Ø§Ù„Ø±Ø§ÙˆÙŠ ØºÙŠØ± Ù…ÙˆØ¬ÙˆØ¯.");
    }

    const references = hadiths.filter((hadith) =>
      hadith.isnads.some((isnad) => isnad.narrators.includes(id)),
    );
    if (references.length > 0) {
      throw new ConflictError(
        "NARRATOR_IN_USE",
        `Ù„Ø§ ÙŠÙ…ÙƒÙ† Ø­Ø°Ù Ø§Ù„Ø±Ø§ÙˆÙŠ Ù„Ø£Ù†Ù‡ Ù…Ø°ÙƒÙˆØ± ÙÙŠ ${references.length} Ø­Ø¯ÙŠØ«Ù‹Ø§. Ø§Ø­Ø°Ù Ø§Ù„Ø¥Ø³Ù†Ø§Ø¯ Ø£Ùˆ Ø§Ø³ØªØ¨Ø¯Ù„ Ø§Ù„Ø±Ø§ÙˆÙŠ Ø£ÙˆÙ„Ù‹Ø§.`,
        { hadithIds: references.map((hadith) => hadith.id) },
      );
    }

    await store.writeCollection(
      "narrators",
      narrators.filter((item) => item.id !== id),
    );
  });
}
