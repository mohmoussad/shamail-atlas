import {
  DATASET_METADATA,
  datasetSchema,
  validateDatasetIntegrity,
  type Dataset,
  type DatasetSummary,
  type ImportResult,
  type ImportValidationResult,
  type ValidationIssue,
} from "@shamail/shared";
import type { DataStore } from "../store/jsonStore.js";
import {
  formatZodIssues,
  summaryOf,
} from "../store/jsonStore.js";
import { ValidationError } from "../lib/errors.js";
import { findDuplicateNarratorGroups } from "./narrators.js";

export async function buildFullDataset(store: DataStore): Promise<Dataset> {
  const dataset = await store.readAll();
  return dataset;
}

export async function exportData(store: DataStore, collection: string) {
  if (collection === "narrators") return store.readCollection("narrators");
  if (collection === "chapters") return store.readCollection("chapters");
  if (collection === "hadiths") return store.readCollection("hadiths");

  const dataset = await buildFullDataset(store);
  return {
    ...DATASET_METADATA,
    exportedAt: new Date().toISOString(),
    ...dataset,
  };
}

export function validateImportValue(value: unknown): {
  result: ImportValidationResult;
  dataset: Dataset | null;
} {
  const emptySummary: DatasetSummary = {
    narrators: 0,
    chapters: 0,
    hadiths: 0,
    isnads: 0,
  };

  const parsed = datasetSchema.safeParse(value);
  if (!parsed.success) {
    return {
      result: {
        valid: false,
        errors: formatZodIssues(parsed.error),
        warnings: [],
        summary: emptySummary,
      },
      dataset: null,
    };
  }

  const dataset = parsed.data;
  const errors = validateDatasetIntegrity(dataset);
  const warnings = buildWarnings(dataset);

  return {
    result: {
      valid: errors.length === 0,
      errors,
      warnings,
      summary: summaryOf(dataset),
    },
    dataset,
  };
}

function buildWarnings(dataset: Dataset): ValidationIssue[] {
  const warnings: ValidationIssue[] = [];

  if (
    dataset.narrators.length === 0 &&
    dataset.chapters.length === 0 &&
    dataset.hadiths.length === 0
  ) {
    warnings.push({
      code: "EMPTY_DATASET",
      message: "مجموعة البيانات فارغة تمامًا.",
    });
  }

  const duplicates = findDuplicateNarratorGroups(dataset.narrators);
  duplicates.slice(0, 10).forEach((group) => {
    warnings.push({
      code: "POSSIBLE_DUPLICATE_NARRATOR",
      message: `قد يكون هؤلاء الرواة شخصًا واحدًا: ${group.narrators
        .map((narrator) => narrator.name)
        .join("، ")}`,
    });
  });

  let draftsWithoutIsnad = 0;
  let repeatedNarratorChains = 0;
  dataset.hadiths.forEach((hadith) => {
    if (hadith.status === "draft" && hadith.isnads.every((isnad) => isnad.narrators.length === 0)) {
      draftsWithoutIsnad += 1;
    }
    hadith.isnads.forEach((isnad) => {
      if (new Set(isnad.narrators).size !== isnad.narrators.length) {
        repeatedNarratorChains += 1;
      }
    });
  });

  if (draftsWithoutIsnad > 0) {
    warnings.push({
      code: "DRAFTS_WITHOUT_ISNAD",
      message: `يوجد ${draftsWithoutIsnad} حديثًا مسودة دون إسناد (مسموح للمسودات).`,
    });
  }

  if (repeatedNarratorChains > 0) {
    warnings.push({
      code: "REPEATED_NARRATOR_IN_CHAIN",
      message: `يوجد ${repeatedNarratorChains} إسنادًا يتكرر فيه الراوي نفسه.`,
    });
  }

  return warnings;
}

export async function validateImport(store: DataStore, value: unknown): Promise<ImportValidationResult> {
  void store;
  return validateImportValue(value).result;
}

export async function importDataset(
  store: DataStore,
  datasetValue: unknown,
): Promise<ImportResult> {
  const { result, dataset } = validateImportValue(datasetValue);
  if (!dataset) {
    throw new ValidationError("ملف البيانات غير صالح بنيويًا.", result.errors);
  }
  if (!result.valid) {
    throw new ValidationError("لا يمكن الاستيراد بسبب أخطاء في البيانات.", result.errors);
  }

  const { backupFile } = await store.replaceDataset(dataset);
  return {
    backupFile,
    summary: result.summary,
  };
}

export async function createBackup(store: DataStore) {
  return store.runExclusive(async () => {
    const fileName = await store.createBackup();
    return { file: fileName, createdAt: new Date().toISOString() };
  });
}

export async function restoreBackup(
  store: DataStore,
  fileName: string,
): Promise<ImportResult & { restoredFrom: string }> {
  const dataset = await store.readBackup(fileName);
  const { result } = validateImportValue(dataset);
  if (!result.valid) {
    throw new ValidationError("النسخة الاحتياطية تحتوي أخطاء بنيوية.", result.errors);
  }

  const { backupFile } = await store.replaceDataset(dataset);
  return {
    backupFile,
    summary: result.summary,
    restoredFrom: fileName,
  };
}
