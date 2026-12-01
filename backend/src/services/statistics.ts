import {
  validateDatasetIntegrity,
  type Hadith,
  type NarratorChapterCount,
  type NarratorHadithSummary,
  type NarratorRelationCount,
  type NarratorStatistics,
  type RecentHadith,
  type Statistics,
} from "@shamail/shared";
import type { DataStore } from "../store/jsonStore.js";
import { NotFoundError } from "../lib/errors.js";

export function textPreview(text: string, limit = 120): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.length > limit ? `${cleaned.slice(0, limit)}…` : cleaned;
}

export async function getStatistics(store: DataStore): Promise<Statistics> {
  const dataset = await store.readAll();
  const chapterNames = new Map(
    dataset.chapters.map((chapter) => [chapter.id, chapter.name]),
  );

  const statusCounts = { draft: 0, reviewed: 0, verified: 0 };
  dataset.hadiths.forEach((hadith) => {
    statusCounts[hadith.status] += 1;
  });

  const recentHadiths: RecentHadith[] = dataset.hadiths
    .slice(-6)
    .reverse()
    .map((hadith) => ({
      id: hadith.id,
      number: hadith.number,
      chapterId: hadith.chapterId,
      chapterName: chapterNames.get(hadith.chapterId) ?? null,
      status: hadith.status,
      textPreview: textPreview(hadith.text),
      isnadCount: hadith.isnads.length,
    }));

  const issues = validateDatasetIntegrity(dataset);

  return {
    totals: {
      hadiths: dataset.hadiths.length,
      narrators: dataset.narrators.length,
      chapters: dataset.chapters.length,
      isnads: dataset.hadiths.reduce(
        (total, hadith) => total + hadith.isnads.length,
        0,
      ),
    },
    statusCounts,
    recentHadiths,
    recentNarrators: dataset.narrators.slice(-6).reverse(),
    integrity: { ok: issues.length === 0, issues },
  };
}

interface NarratorAccumulator {
  hadithIds: Set<string>;
  isnadPaths: number;
  occurrences: number;
  teachers: Map<string, number>;
  students: Map<string, number>;
  chapters: Map<string, number>;
  hadiths: Map<string, NarratorHadithSummary>;
}

export async function getNarratorStatistics(
  store: DataStore,
  narratorId: string,
): Promise<NarratorStatistics> {
  const dataset = await store.readAll();
  const narrator = dataset.narrators.find((item) => item.id === narratorId);
  if (!narrator) {
    throw new NotFoundError("الراوي غير موجود.");
  }

  const names = new Map(
    dataset.narrators.map((item) => [item.id, item.name] as const),
  );
  const chapterNames = new Map(
    dataset.chapters.map((chapter) => [chapter.id, chapter.name] as const),
  );
  const accumulator: NarratorAccumulator = {
    hadithIds: new Set(),
    isnadPaths: 0,
    occurrences: 0,
    teachers: new Map(),
    students: new Map(),
    chapters: new Map(),
    hadiths: new Map(),
  };

  const increment = (map: Map<string, number>, key: string) => {
    map.set(key, (map.get(key) ?? 0) + 1);
  };

  for (const hadith of dataset.hadiths) {
    const containingPaths = hadith.isnads.filter((isnad) =>
      isnad.narrators.includes(narratorId),
    );
    if (containingPaths.length === 0) continue;

    const isNewHadith = !accumulator.hadithIds.has(hadith.id);
    accumulator.hadithIds.add(hadith.id);
    if (isNewHadith) increment(accumulator.chapters, hadith.chapterId);

    const summary = getOrCreateSummary(accumulator, hadith, chapterNames);
    summary.isnadCount += containingPaths.length;

    for (const isnad of containingPaths) {
      const seenInPath = new Set<string>();
      isnad.narrators.forEach((id, index) => {
        if (id !== narratorId) return;
        if (!seenInPath.has(id)) {
          accumulator.isnadPaths += 1;
          seenInPath.add(id);
        }
        accumulator.occurrences += 1;

        const teacherId = isnad.narrators[index + 1];
        if (teacherId && teacherId !== narratorId) {
          increment(accumulator.teachers, teacherId);
        }
        const studentId = isnad.narrators[index - 1];
        if (studentId && studentId !== narratorId) {
          increment(accumulator.students, studentId);
        }
      });
    }
  }

  const toRelations = (map: Map<string, number>): NarratorRelationCount[] =>
    [...map.entries()]
      .map(([id, count]) => ({
        narratorId: id,
        narratorName: names.get(id) ?? id,
        count,
      }))
      .sort((a, b) => b.count - a.count || a.narratorName.localeCompare(b.narratorName, "ar"));

  const chapters: NarratorChapterCount[] = [...accumulator.chapters.entries()]
    .map(([chapterId, count]) => ({
      chapterId,
      chapterName: chapterNames.get(chapterId) ?? null,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    narratorId,
    distinctHadiths: accumulator.hadithIds.size,
    isnadPaths: accumulator.isnadPaths,
    occurrences: accumulator.occurrences,
    teachers: toRelations(accumulator.teachers),
    students: toRelations(accumulator.students),
    chapters,
    hadiths: [...accumulator.hadiths.values()].sort(
      (a, b) => a.number - b.number,
    ),
  };
}

function getOrCreateSummary(
  accumulator: NarratorAccumulator,
  hadith: Hadith,
  chapterNames: Map<string, string>,
): NarratorHadithSummary {
  const existing = accumulator.hadiths.get(hadith.id);
  if (existing) return existing;

  const summary: NarratorHadithSummary = {
    id: hadith.id,
    number: hadith.number,
    chapterId: hadith.chapterId,
    chapterName: chapterNames.get(hadith.chapterId) ?? null,
    status: hadith.status,
    textPreview: textPreview(hadith.text),
    isnadCount: 0,
  };
  accumulator.hadiths.set(hadith.id, summary);
  return summary;
}
