import type {
  Hadith,
  HadithInput,
  HadithUpdateInput,
  Isnad,
  IsnadInput,
} from "@shamail/shared";
import type { DataStore } from "../store/jsonStore.js";
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../lib/errors.js";
import { generateId, generateIsnadId } from "./ids.js";

export async function listHadiths(store: DataStore): Promise<Hadith[]> {
  return store.readCollection("hadiths");
}

export async function getHadith(store: DataStore, id: string): Promise<Hadith> {
  const hadiths = await store.readCollection("hadiths");
  const hadith = hadiths.find((item) => item.id === id);
  if (!hadith) {
    throw new NotFoundError("الحديث غير موجود.");
  }
  return hadith;
}

export async function createHadith(
  store: DataStore,
  input: HadithInput,
): Promise<Hadith> {
  return store.runExclusive(async () => {
    const [hadiths, chapters, narrators] = await Promise.all([
      store.readCollection("hadiths"),
      store.readCollection("chapters"),
      store.readCollection("narrators"),
    ]);

    assertChapterExists(chapters, input.chapterId);
    assertHadithNumberUnique(hadiths, input.number);

    const hadithId = generateId("h", hadiths.map((item) => item.id));
    const usedIsnadIds = collectIsnadIds(hadiths);
    const isnads = normalizeIsnads(
      input.isnads ?? [],
      hadithId,
      usedIsnadIds,
      new Set<string>(),
    );

    const hadith: Hadith = {
      id: hadithId,
      number: input.number,
      chapterId: input.chapterId,
      text: input.text ?? "",
      originalIsnadText: input.originalIsnadText ?? "",
      propheticRelation: input.propheticRelation ?? "unknown",
      isnads,
      source: {
        edition: input.source?.edition ?? "",
        page: input.source?.page ?? null,
      },
      status: input.status ?? "draft",
      notes: input.notes ?? "",
    };

    assertNarratorReferences(narrators.map((narrator) => narrator.id), hadith);
    assertVerifiedHadith(hadith);

    hadiths.push(hadith);
    await store.writeCollection("hadiths", hadiths);
    return hadith;
  });
}

export async function updateHadith(
  store: DataStore,
  id: string,
  input: HadithUpdateInput,
): Promise<Hadith> {
  return store.runExclusive(async () => {
    const [hadiths, chapters, narrators] = await Promise.all([
      store.readCollection("hadiths"),
      store.readCollection("chapters"),
      store.readCollection("narrators"),
    ]);

    const index = hadiths.findIndex((item) => item.id === id);
    if (index < 0) {
      throw new NotFoundError("الحديث غير موجود.");
    }

    const existing = hadiths[index];
    const number = input.number ?? existing.number;
    const chapterId = input.chapterId ?? existing.chapterId;

    assertChapterExists(chapters, chapterId);
    assertHadithNumberUnique(hadiths, number, id);

    const usedIsnadIds = collectIsnadIds(hadiths);
    const currentIds = new Set(existing.isnads.map((isnad) => isnad.id));
    currentIds.forEach((isnadId) => usedIsnadIds.delete(isnadId));

    const isnads =
      input.isnads === undefined
        ? existing.isnads
        : normalizeIsnads(input.isnads, id, usedIsnadIds, currentIds);

    const updated: Hadith = {
      ...existing,
      number,
      chapterId,
      text: input.text ?? existing.text,
      originalIsnadText:
        input.originalIsnadText ?? existing.originalIsnadText,
      propheticRelation: input.propheticRelation ?? existing.propheticRelation,
      isnads,
      source:
        input.source === undefined
          ? existing.source
          : {
              edition: input.source.edition ?? "",
              page: input.source.page ?? null,
            },
      status: input.status ?? existing.status,
      notes: input.notes ?? existing.notes,
    };

    assertNarratorReferences(narrators.map((narrator) => narrator.id), updated);
    assertVerifiedHadith(updated);

    hadiths[index] = updated;
    await store.writeCollection("hadiths", hadiths);
    return updated;
  });
}

export async function deleteHadith(store: DataStore, id: string): Promise<void> {
  await store.runExclusive(async () => {
    const hadiths = await store.readCollection("hadiths");
    if (!hadiths.some((hadith) => hadith.id === id)) {
      throw new NotFoundError("الحديث غير موجود.");
    }
    await store.writeCollection(
      "hadiths",
      hadiths.filter((hadith) => hadith.id !== id),
    );
  });
}

export function collectIsnadIds(hadiths: Hadith[]): Set<string> {
  const ids = new Set<string>();
  hadiths.forEach((hadith) => {
    hadith.isnads.forEach((isnad) => ids.add(isnad.id));
  });
  return ids;
}

function normalizeIsnads(
  inputs: IsnadInput[],
  hadithId: string,
  usedIsnadIds: Set<string>,
  allowedExistingIds: Set<string>,
): Isnad[] {
  return inputs.map((input) => {
    let isnadId = input.id;
    if (isnadId) {
      if (usedIsnadIds.has(isnadId) && !allowedExistingIds.has(isnadId)) {
        throw new ConflictError(
          "DUPLICATE_ISNAD_ID",
          `معرّف الإسناد ${isnadId} مستخدم في حديث آخر.`,
        );
      }
      if (usedIsnadIds.has(isnadId) && allowedExistingIds.has(isnadId)) {
        // Reusing an ID that already belongs to this hadith is valid, but a
        // second occurrence in the same payload must still be rejected.
        throw new ConflictError(
          "DUPLICATE_ISNAD_ID",
          `معرّف الإسناد ${isnadId} مكرر داخل الحديث.`,
        );
      }
      usedIsnadIds.add(isnadId);
    } else {
      isnadId = generateIsnadId(hadithId, usedIsnadIds);
    }

    return {
      id: isnadId,
      narrators: [...(input.narrators ?? [])],
      notes: input.notes ?? "",
      termination: input.termination ?? "unknown",
    };
  });
}

function assertChapterExists(
  chapters: Array<{ id: string }>,
  chapterId: string,
): void {
  if (!chapters.some((chapter) => chapter.id === chapterId)) {
    throw new ValidationError("الباب المحدد غير موجود.", {
      chapterId,
    });
  }
}

function assertHadithNumberUnique(
  hadiths: Hadith[],
  number: number,
  excludeId?: string,
): void {
  if (
    hadiths.some(
      (hadith) => hadith.number === number && hadith.id !== excludeId,
    )
  ) {
    throw new ConflictError(
      "DUPLICATE_HADITH_NUMBER",
      `رقم الحديث ${number} مستخدم بالفعل.`,
    );
  }
}

function assertNarratorReferences(
  narratorIds: string[],
  hadith: Hadith,
): void {
  const known = new Set(narratorIds);
  const missing = new Set<string>();
  hadith.isnads.forEach((isnad) => {
    isnad.narrators.forEach((narratorId) => {
      if (!known.has(narratorId)) missing.add(narratorId);
    });
  });

  if (missing.size > 0) {
    throw new ValidationError(
      "بعض الرواة المحددين في الإسناد غير موجودين.",
      { missingNarratorIds: [...missing] },
    );
  }
}

function assertVerifiedHadith(hadith: Hadith): void {
  if (
    hadith.status === "verified" &&
    !hadith.isnads.some((isnad) => isnad.narrators.length > 0)
  ) {
    throw new ValidationError(
      "لا يمكن تحديد الحديث كـ«تم التحقق» قبل إضافة إسناد واحد غير فارغ على الأقل.",
    );
  }
}
