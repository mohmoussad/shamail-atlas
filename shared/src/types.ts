import type { z } from "zod";
import type { GraphSummary } from "./graph.js";
import type {
  chapterCreateSchema,
  chapterSchema,
  chapterUpdateSchema,
  datasetSchema,
  hadithCreateSchema,
  hadithSchema,
  hadithUpdateSchema,
  isnadInputSchema,
  isnadSchema,
  narratorCreateSchema,
  narratorSchema,
  narratorUpdateSchema,
} from "./schemas.js";
import type {
  Generation,
  HadithStatus,
  IsnadTermination,
} from "./constants.js";

export type Narrator = z.infer<typeof narratorSchema>;
export type NarratorInput = z.input<typeof narratorCreateSchema>;
export type NarratorUpdateInput = z.input<typeof narratorUpdateSchema>;

export type Chapter = z.infer<typeof chapterSchema>;
export type ChapterInput = z.input<typeof chapterCreateSchema>;
export type ChapterUpdateInput = z.input<typeof chapterUpdateSchema>;

export type Isnad = z.infer<typeof isnadSchema>;
export type IsnadInput = z.input<typeof isnadInputSchema>;

export type Hadith = z.infer<typeof hadithSchema>;
export type HadithInput = z.input<typeof hadithCreateSchema>;
export type HadithUpdateInput = z.input<typeof hadithUpdateSchema>;

export type Dataset = z.infer<typeof datasetSchema>;

export type { Generation, HadithStatus, IsnadTermination };

export interface ValidationIssue {
  code: string;
  message: string;
  path?: string;
}

export interface DatasetSummary {
  narrators: number;
  chapters: number;
  hadiths: number;
  isnads: number;
}

export interface ImportValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  summary: DatasetSummary;
}

export interface RecentHadith {
  id: string;
  number: number;
  chapterId: string;
  chapterName: string | null;
  status: HadithStatus;
  textPreview: string;
  isnadCount: number;
}

export interface Statistics {
  graph?: GraphSummary;
  totals: {
    hadiths: number;
    narrators: number;
    chapters: number;
    isnads: number;
  };
  statusCounts: Record<HadithStatus, number>;
  recentHadiths: RecentHadith[];
  recentNarrators: Narrator[];
  integrity: {
    ok: boolean;
    issues: ValidationIssue[];
  };
}

export interface NarratorRelationCount {
  narratorId: string;
  narratorName: string;
  count: number;
}

export interface NarratorChapterCount {
  chapterId: string;
  chapterName: string | null;
  count: number;
}

export interface NarratorHadithSummary {
  id: string;
  number: number;
  chapterId: string;
  chapterName: string | null;
  status: HadithStatus;
  textPreview: string;
  isnadCount: number;
}

export interface NarratorStatistics {
  narratorId: string;
  distinctHadiths: number;
  isnadPaths: number;
  occurrences: number;
  teachers: NarratorRelationCount[];
  students: NarratorRelationCount[];
  chapters: NarratorChapterCount[];
  hadiths: NarratorHadithSummary[];
}

export interface DuplicateGroup {
  key: string;
  reasons: string[];
  narrators: Narrator[];
}

export interface DuplicateReport {
  groups: DuplicateGroup[];
}

export interface BackupInfo {
  file: string;
  size: number;
  createdAt: string;
}

export interface ImportResult {
  backupFile: string;
  summary: DatasetSummary;
}

export interface HealthStatus {
  status: "ok" | "degraded";
  dataDir: string;
  backupsDir: string;
  files: Record<string, { exists: boolean; valid: boolean; error?: string }>;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
