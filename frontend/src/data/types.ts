import type {
  BackupInfo,
  Chapter,
  ChapterInput,
  Dataset,
  DuplicateReport,
  Hadith,
  HadithInput,
  ImportResult,
  ImportValidationResult,
  Narrator,
  NarratorInput,
  NarratorStatistics,
  Statistics,
} from "@shamail/shared";
import type { AppMode } from "../config/appMode";

export type { AppMode };

export type ExportTarget = "all" | "narrators" | "chapters" | "hadiths";

/**
 * Read operations shared by the local API provider and the static provider.
 * Both implementations return the same domain types, so pages and search logic
 * are identical in admin and public mode.
 */
export interface ReadProvider {
  listNarrators(): Promise<Narrator[]>;
  getNarrator(id: string): Promise<Narrator>;
  listChapters(): Promise<Chapter[]>;
  getChapter(id: string): Promise<Chapter>;
  listHadiths(): Promise<Hadith[]>;
  getHadith(id: string): Promise<Hadith>;
  getStatistics(): Promise<Statistics>;
  getNarratorStatistics(id: string): Promise<NarratorStatistics>;
  getDuplicateNarrators(): Promise<DuplicateReport>;
}

/**
 * Mutating and maintenance operations. The static provider deliberately does
 * not implement these at all: public mode has no fake no-op writes.
 */
export interface WriteProvider {
  createNarrator(input: NarratorInput): Promise<Narrator>;
  updateNarrator(id: string, input: Partial<NarratorInput>): Promise<Narrator>;
  deleteNarrator(id: string): Promise<void>;

  createChapter(input: ChapterInput): Promise<Chapter>;
  updateChapter(id: string, input: Partial<ChapterInput>): Promise<Chapter>;
  deleteChapter(id: string): Promise<void>;

  createHadith(input: HadithInput): Promise<Hadith>;
  updateHadith(id: string, input: Partial<HadithInput>): Promise<Hadith>;
  deleteHadith(id: string): Promise<void>;

  validateImport(dataset: unknown): Promise<ImportValidationResult>;
  importDataset(dataset: Dataset): Promise<ImportResult>;

  createBackup(): Promise<{ file: string; createdAt: string }>;
  listBackups(): Promise<BackupInfo[]>;
  restoreBackup(file: string): Promise<ImportResult & { restoredFrom: string }>;
  exportData(target: ExportTarget): Promise<string>;
}

export interface DataProvider {
  readonly mode: AppMode;
  readonly reads: ReadProvider;
  readonly writes?: WriteProvider;
}
