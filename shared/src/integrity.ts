import type { Dataset, Hadith, Isnad, ValidationIssue } from "./types.js";

export function isNonEmptyIsnad(isnad: Isnad): boolean {
  return isnad.narrators.length > 0;
}

export function hasVerifiableIsnad(hadith: Hadith): boolean {
  return hadith.isnads.some(isNonEmptyIsnad);
}

/**
 * Structural integrity checks for a complete dataset.
 * These checks never claim scholarly authenticity; they only protect references,
 * uniqueness and structural requirements.
 */
export function validateDatasetIntegrity(dataset: Dataset): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const narratorIds = new Set<string>();
  const chapterIds = new Set<string>();
  const chapterNumbers = new Map<number, string>();
  const hadithIds = new Set<string>();
  const hadithNumbers = new Map<number, string>();
  const isnadIds = new Map<string, string>();

  dataset.narrators.forEach((narrator, index) => {
    if (narratorIds.has(narrator.id)) {
      issues.push({
        code: "DUPLICATE_ID",
        message: `معرّف الراوي مكرر: ${narrator.id}`,
        path: `narrators[${index}].id`,
      });
    }
    narratorIds.add(narrator.id);
  });

  dataset.chapters.forEach((chapter, index) => {
    if (chapterIds.has(chapter.id)) {
      issues.push({
        code: "DUPLICATE_ID",
        message: `معرّف الباب مكرر: ${chapter.id}`,
        path: `chapters[${index}].id`,
      });
    }
    chapterIds.add(chapter.id);

    const previous = chapterNumbers.get(chapter.number);
    if (previous) {
      issues.push({
        code: "DUPLICATE_CHAPTER_NUMBER",
        message: `رقم الباب ${chapter.number} مستخدم في أكثر من باب`,
        path: `chapters[${index}].number`,
      });
    } else {
      chapterNumbers.set(chapter.number, chapter.id);
    }
  });

  dataset.hadiths.forEach((hadith, index) => {
    if (hadithIds.has(hadith.id)) {
      issues.push({
        code: "DUPLICATE_ID",
        message: `معرّف الحديث مكرر: ${hadith.id}`,
        path: `hadiths[${index}].id`,
      });
    }
    hadithIds.add(hadith.id);

    const previousNumber = hadithNumbers.get(hadith.number);
    if (previousNumber) {
      issues.push({
        code: "DUPLICATE_HADITH_NUMBER",
        message: `رقم الحديث ${hadith.number} مستخدم في أكثر من حديث`,
        path: `hadiths[${index}].number`,
      });
    } else {
      hadithNumbers.set(hadith.number, hadith.id);
    }

    if (!chapterIds.has(hadith.chapterId)) {
      issues.push({
        code: "MISSING_CHAPTER",
        message: `الباب غير موجود: ${hadith.chapterId}`,
        path: `hadiths[${index}].chapterId`,
      });
    }

    if (hadith.status === "verified" && !hasVerifiableIsnad(hadith)) {
      issues.push({
        code: "VERIFIED_WITHOUT_ISNAD",
        message: `الحديث ${hadith.number} محدد كـ«تم التحقق» دون أي إسناد غير فارغ`,
        path: `hadiths[${index}]`,
      });
    }

    hadith.isnads.forEach((isnad, isnadIndex) => {
      const previousOwner = isnadIds.get(isnad.id);
      if (previousOwner) {
        issues.push({
          code: "DUPLICATE_ISNAD_ID",
          message: `معرّف الإسناد مكرر: ${isnad.id}`,
          path: `hadiths[${index}].isnads[${isnadIndex}].id`,
        });
      } else {
        isnadIds.set(isnad.id, hadith.id);
      }

      isnad.narrators.forEach((narratorId, narratorIndex) => {
        if (!narratorIds.has(narratorId)) {
          issues.push({
            code: "MISSING_NARRATOR",
            message: `الراوي غير موجود: ${narratorId}`,
            path: `hadiths[${index}].isnads[${isnadIndex}].narrators[${narratorIndex}]`,
          });
        }
      });
    });
  });

  return issues;
}
