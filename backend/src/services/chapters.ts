import type {
  Chapter,
  ChapterInput,
  ChapterUpdateInput,
} from "@shamail/shared";
import type { DataStore } from "../store/jsonStore.js";
import { ConflictError, NotFoundError } from "../lib/errors.js";
import { generateId } from "./ids.js";

export async function listChapters(store: DataStore): Promise<Chapter[]> {
  return store.readCollection("chapters");
}

export async function getChapter(store: DataStore, id: string): Promise<Chapter> {
  const chapters = await store.readCollection("chapters");
  const chapter = chapters.find((item) => item.id === id);
  if (!chapter) {
    throw new NotFoundError("الباب غير موجود.");
  }
  return chapter;
}

export async function createChapter(
  store: DataStore,
  input: ChapterInput,
): Promise<Chapter> {
  return store.runExclusive(async () => {
    const chapters = await store.readCollection("chapters");
    if (chapters.some((chapter) => chapter.number === input.number)) {
      throw new ConflictError(
        "DUPLICATE_CHAPTER_NUMBER",
        `رقم الباب ${input.number} مستخدم بالفعل.`,
      );
    }

    const chapter: Chapter = {
      id: generateId("ch", chapters.map((item) => item.id)),
      number: input.number,
      name: input.name.trim(),
      notes: input.notes ?? "",
    };

    chapters.push(chapter);
    await store.writeCollection("chapters", chapters);
    return chapter;
  });
}

export async function updateChapter(
  store: DataStore,
  id: string,
  input: ChapterUpdateInput,
): Promise<Chapter> {
  return store.runExclusive(async () => {
    const chapters = await store.readCollection("chapters");
    const index = chapters.findIndex((item) => item.id === id);
    if (index < 0) {
      throw new NotFoundError("الباب غير موجود.");
    }

    if (
      input.number !== undefined &&
      chapters.some(
        (chapter) => chapter.id !== id && chapter.number === input.number,
      )
    ) {
      throw new ConflictError(
        "DUPLICATE_CHAPTER_NUMBER",
        `رقم الباب ${input.number} مستخدم بالفعل.`,
      );
    }

    const existing = chapters[index];
    const updated: Chapter = {
      ...existing,
      ...input,
      name: input.name?.trim() ?? existing.name,
    };
    chapters[index] = updated;
    await store.writeCollection("chapters", chapters);
    return updated;
  });
}

export async function deleteChapter(store: DataStore, id: string): Promise<void> {
  await store.runExclusive(async () => {
    const [chapters, hadiths] = await Promise.all([
      store.readCollection("chapters"),
      store.readCollection("hadiths"),
    ]);

    if (!chapters.some((chapter) => chapter.id === id)) {
      throw new NotFoundError("الباب غير موجود.");
    }

    const references = hadiths.filter((hadith) => hadith.chapterId === id);
    if (references.length > 0) {
      throw new ConflictError(
        "CHAPTER_IN_USE",
        `لا يمكن حذف الباب لأنه يحتوي على ${references.length} حديثًا. انقل الأحاديث إلى باب آخر أولًا.`,
        { hadithIds: references.map((hadith) => hadith.id) },
      );
    }

    await store.writeCollection(
      "chapters",
      chapters.filter((chapter) => chapter.id !== id),
    );
  });
}
