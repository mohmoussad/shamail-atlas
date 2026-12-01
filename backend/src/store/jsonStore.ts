import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";
import {
  DATASET_METADATA,
  chapterSchema,
  datasetSchema,
  hadithSchema,
  narratorSchema,
  validateDatasetIntegrity,
  type BackupInfo,
  type Dataset,
  type HealthStatus,
  type ValidationIssue,
} from "@shamail/shared";
import type { ZodError, ZodTypeAny, z } from "zod";
import { formatJson, writeJsonAtomic, writeTextAtomic } from "../lib/atomicFile.js";
import { ApiError, DataCorruptionError } from "../lib/errors.js";
import { Mutex } from "../lib/mutex.js";

const COLLECTION_SCHEMAS = {
  narrators: narratorSchema.array(),
  chapters: chapterSchema.array(),
  hadiths: hadithSchema.array(),
} as const;

export type CollectionName = keyof typeof COLLECTION_SCHEMAS;

export type CollectionMap = {
  narrators: z.infer<(typeof COLLECTION_SCHEMAS)["narrators"]>;
  chapters: z.infer<(typeof COLLECTION_SCHEMAS)["chapters"]>;
  hadiths: z.infer<(typeof COLLECTION_SCHEMAS)["hadiths"]>;
};

export interface DataStoreOptions {
  dataDir: string;
  backupsDir: string;
}

export class DataStore {
  readonly dataDir: string;
  readonly backupsDir: string;
  private readonly mutex = new Mutex();
  private initializationErrors = new Map<CollectionName, string>();

  constructor(options: DataStoreOptions) {
    this.dataDir = path.resolve(options.dataDir);
    this.backupsDir = path.resolve(options.backupsDir);
  }

  filePath(collection: CollectionName): string {
    return path.join(this.dataDir, `${collection}.json`);
  }

  /** Creates missing data/backup directories and empty collection files. */
  async init(): Promise<void> {
    await fs.mkdir(this.dataDir, { recursive: true });
    await fs.mkdir(this.backupsDir, { recursive: true });

    for (const collection of Object.keys(COLLECTION_SCHEMAS) as CollectionName[]) {
      const filePath = this.filePath(collection);
      try {
        await fs.access(filePath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
          await writeTextAtomic(filePath, "[]\n");
        } else {
          throw error;
        }
      }

      try {
        await this.readCollection(collection);
      } catch (error) {
        this.initializationErrors.set(
          collection,
          error instanceof Error ? error.message : String(error),
        );
      }
    }
  }

  runExclusive<T>(operation: () => Promise<T>): Promise<T> {
    return this.mutex.runExclusive(operation);
  }

  async readCollection<C extends CollectionName>(
    collection: C,
  ): Promise<CollectionMap[C]> {
    const filePath = this.filePath(collection);
    let raw: string;

    try {
      raw = await fs.readFile(filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        await writeTextAtomic(filePath, "[]\n");
        return [] as unknown as CollectionMap[C];
      }
      throw new ApiError(
        500,
        "DATA_READ_FAILED",
        `تعذرت قراءة ملف البيانات: ${path.basename(filePath)}`,
        error instanceof Error ? error.message : String(error),
      );
    }

    const withoutBom = raw.replace(/^\uFEFF/, "");
    let parsed: unknown;
    try {
      parsed = JSON.parse(withoutBom);
    } catch (error) {
      throw new DataCorruptionError(
        filePath,
        `ملف البيانات تالف وليس JSON صالحًا: ${path.basename(filePath)}. لم يتم تعديل الملف، يرجى إصلاحه يدويًا.`,
        error instanceof Error ? error.message : String(error),
      );
    }

    const schema = COLLECTION_SCHEMAS[collection] as ZodTypeAny;
    const result = schema.safeParse(parsed);
    if (!result.success) {
      throw new DataCorruptionError(
        filePath,
        `محتويات ملف البيانات غير صالحة: ${path.basename(filePath)}. لم يتم تعديل الملف، يرجى إصلاحه يدويًا.`,
        formatZodIssues(result.error),
      );
    }

    return result.data as CollectionMap[C];
  }

  async readAll(): Promise<Dataset> {
    const [narrators, chapters, hadiths] = await Promise.all([
      this.readCollection("narrators"),
      this.readCollection("chapters"),
      this.readCollection("hadiths"),
    ]);
    return { narrators, chapters, hadiths };
  }

  async writeCollection<C extends CollectionName>(
    collection: C,
    items: CollectionMap[C],
  ): Promise<void> {
    const schema = COLLECTION_SCHEMAS[collection] as ZodTypeAny;
    const result = schema.safeParse(items);
    if (!result.success) {
      throw new ApiError(
        500,
        "DATA_WRITE_INVALID",
        "تم إيقاف الحفظ لأن البيانات الناتجة غير صالحة.",
        formatZodIssues(result.error),
      );
    }

    await writeJsonAtomic(this.filePath(collection), result.data);
  }

  async writeAll(dataset: Dataset): Promise<void> {
    await this.writeCollection("narrators", dataset.narrators);
    await this.writeCollection("chapters", dataset.chapters);
    await this.writeCollection("hadiths", dataset.hadiths);
  }

  /** Creates a timestamped backup outside the data directory. */
  async createBackup(dataset?: Dataset): Promise<string> {
    const snapshot = dataset ?? (await this.readAll());
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    let fileName = `shamail-backup-${stamp}.json`;
    let filePath = path.join(this.backupsDir, fileName);
    let counter = 0;

    while (await pathExists(filePath)) {
      counter += 1;
      fileName = `shamail-backup-${stamp}-${counter}-${randomBytes(2).toString("hex")}.json`;
      filePath = path.join(this.backupsDir, fileName);
    }

    await writeJsonAtomic(filePath, {
      ...DATASET_METADATA,
      exportedAt: new Date().toISOString(),
      ...snapshot,
    });
    return fileName;
  }

  async listBackups(): Promise<BackupInfo[]> {
    await fs.mkdir(this.backupsDir, { recursive: true });
    const entries = await fs.readdir(this.backupsDir, { withFileTypes: true });
    const backups: BackupInfo[] = [];

    for (const entry of entries) {
      if (!entry.isFile() || !entry.name.endsWith(".json")) continue;
      if (!/^shamail-backup-[A-Za-z0-9._-]+\.json$/.test(entry.name)) continue;
      const filePath = path.join(this.backupsDir, entry.name);
      const stats = await fs.stat(filePath);
      backups.push({
        file: entry.name,
        size: stats.size,
        createdAt: stats.mtime.toISOString(),
      });
    }

    return backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async readBackup(fileName: string): Promise<Dataset> {
    if (!/^shamail-backup-[A-Za-z0-9._-]+\.json$/.test(fileName)) {
      throw new ApiError(400, "INVALID_BACKUP_NAME", "اسم ملف النسخة الاحتياطية غير صالح.");
    }

    const filePath = path.resolve(this.backupsDir, fileName);
    if (path.dirname(filePath) !== this.backupsDir) {
      throw new ApiError(400, "INVALID_BACKUP_NAME", "اسم ملف النسخة الاحتياطية غير صالح.");
    }

    let raw: string;
    try {
      raw = await fs.readFile(filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new ApiError(404, "BACKUP_NOT_FOUND", "النسخة الاحتياطية غير موجودة.");
      }
      throw error;
    }

    return parseDataset(JSON.parse(raw.replace(/^\uFEFF/, "")));
  }

  /**
   * Validates and atomically applies a complete dataset. The previous dataset
   * is backed up first; if any write fails, the previous files are restored.
   */
  async replaceDataset(dataset: Dataset): Promise<{ backupFile: string }> {
    return this.mutex.runExclusive(async () => {
      const issues = validateDatasetIntegrity(dataset);
      if (issues.length > 0) {
        throw new ApiError(400, "INVALID_DATASET", "مجموعة البيانات تحتوي أخطاء بنيوية.", issues);
      }

      const previous = await this.readAll();
      const backupFile = await this.createBackup(previous);

      try {
        await this.writeAll(dataset);
      } catch (writeError) {
        try {
          await this.writeAll(previous);
        } catch (rollbackError) {
          throw new ApiError(
            500,
            "IMPORT_ROLLBACK_FAILED",
            `فشل الاستيراد وفشلت استعادة البيانات السابقة. النسخة الاحتياطية متاحة في: ${backupFile}`,
            {
              writeError: errorMessage(writeError),
              rollbackError: errorMessage(rollbackError),
            },
          );
        }

        throw new ApiError(
          500,
          "IMPORT_WRITE_FAILED",
          `فشل الاستيراد وتمت استعادة البيانات السابقة. النسخة الاحتياطية: ${backupFile}`,
          errorMessage(writeError),
        );
      }

      return { backupFile };
    });
  }

  async health(): Promise<HealthStatus> {
    const files: HealthStatus["files"] = {};

    for (const collection of Object.keys(COLLECTION_SCHEMAS) as CollectionName[]) {
      const filePath = this.filePath(collection);
      let exists = true;
      try {
        await fs.access(filePath);
      } catch {
        exists = false;
      }

      try {
        await this.readCollection(collection);
        files[collection] = { exists, valid: true };
      } catch (error) {
        files[collection] = {
          exists,
          valid: false,
          error:
            this.initializationErrors.get(collection) ??
            (error instanceof Error ? error.message : String(error)),
        };
      }
    }

    const degraded = Object.values(files).some((file) => !file.valid);
    return {
      status: degraded ? "degraded" : "ok",
      dataDir: this.dataDir,
      backupsDir: this.backupsDir,
      files,
    };
  }

  async readBackupFileContent(fileName: string): Promise<string> {
    const filePath = path.resolve(this.backupsDir, fileName);
    if (path.dirname(filePath) !== this.backupsDir) {
      throw new ApiError(400, "INVALID_BACKUP_NAME", "اسم ملف النسخة الاحتياطية غير صالح.");
    }
    return fs.readFile(filePath, "utf8");
  }
}

export function parseDataset(value: unknown): Dataset {
  const result = datasetSchema.safeParse(value);
  if (!result.success) {
    throw new ApiError(
      400,
      "INVALID_DATASET",
      "ملف البيانات غير صالح بنيويًا.",
      formatZodIssues(result.error),
    );
  }
  return result.data;
}

export function summaryOf(dataset: Dataset) {
  return {
    narrators: dataset.narrators.length,
    chapters: dataset.chapters.length,
    hadiths: dataset.hadiths.length,
    isnads: dataset.hadiths.reduce((total, hadith) => total + hadith.isnads.length, 0),
  };
}

export function formatZodIssues(error: ZodError): ValidationIssue[] {
  return error.issues.map((issue) => ({
    code: issue.code,
    message: issue.message,
    path: issue.path.join("."),
  }));
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

async function pathExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export { formatJson };
