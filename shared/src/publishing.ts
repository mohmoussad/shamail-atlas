import { z } from "zod";
import { hadithStatusSchema, narratorSchema } from "./schemas.js";
import type {
  Dataset,
  DatasetSummary,
  Hadith,
  Narrator,
  Chapter,
  ValidationIssue,
} from "./types.js";

/**
 * Version of the *shape* of files under data/generated. Bump when a generated
 * file changes incompatibly so validation rejects stale committed files.
 */
export const PUBLISHING_SCHEMA_VERSION = 2;

/**
 * Version of the algorithms that produce generated files. Bump whenever the
 * calculation changes so old generated output is reported as stale.
 */
export const GENERATOR_VERSION = 3;

export const GENERATOR_NAME = "shamail-atlas-publishing";

/**
 * Editorial states that are safe to publish. Drafts stay in the source dataset
 * but never leave the local machine through the public build.
 */
export const PUBLISHABLE_HADITH_STATUSES = ["reviewed", "verified"] as const;

export type PublishableHadithStatus =
  (typeof PUBLISHABLE_HADITH_STATUSES)[number];

export function isPublishableHadith(hadith: Hadith): boolean {
  return (PUBLISHABLE_HADITH_STATUSES as readonly string[]).includes(
    hadith.status,
  );
}

export const PUBLIC_DATA_FILES = [
  "chapters.json",
  "hadiths.json",
  "narrators.json",
  "statistics.json",
  "metadata.json",
  "graph.json",
  "narrator-statistics.json",
  "chapter-statistics.json",
] as const;

export type PublicDataFile = (typeof PUBLIC_DATA_FILES)[number];

/** Generated file names. Both are committed and published unchanged. */
export const GENERATED_FILES = {
  statistics: "statistics.json",
  metadata: "metadata.json",
  graph: "graph.json",
  narratorStatistics: "narrator-statistics.json",
  chapterStatistics: "chapter-statistics.json",
} as const;

export const SOURCE_FILES = {
  narrators: "narrators.json",
  chapters: "chapters.json",
  hadiths: "hadiths.json",
} as const;

export interface DatasetMetadata {
  schemaVersion: number;
  generatorVersion: number;
  generatedAt: string;
  sourceHash: string;
  hadithCount: number;
  narratorCount: number;
  chapterCount: number;
  isnadCount: number;
}

/**
 * Explicit field allowlist for the public dataset. Building records field by
 * field means a future private field cannot leak into the deployed JSON just
 * because it exists on the domain type.
 */
export function toPublicDataset(dataset: Dataset): Dataset {
  const narrators: Narrator[] = dataset.narrators.map((narrator) => ({
    id: narrator.id,
    name: narrator.name,
    fullName: narrator.fullName,
    aliases: [...narrator.aliases],
    generation: narrator.generation,
    tabaqa: narrator.tabaqa,
    birthYear: narrator.birthYear,
    deathYear: narrator.deathYear,
    birthPlace: narrator.birthPlace,
    residence: [...narrator.residence],
    biography: narrator.biography,
    references: [...narrator.references],
    notes: narrator.notes,
  }));

  const chapters: Chapter[] = dataset.chapters.map((chapter) => ({
    id: chapter.id,
    number: chapter.number,
    name: chapter.name,
    notes: chapter.notes,
  }));

  const hadiths: Hadith[] = dataset.hadiths
    .filter(isPublishableHadith)
    .map((hadith) => ({
      id: hadith.id,
      number: hadith.number,
      chapterId: hadith.chapterId,
      text: hadith.text,
      originalIsnadText: hadith.originalIsnadText,
      propheticRelation: hadith.propheticRelation,
      isnads: hadith.isnads.map((isnad) => ({
        id: isnad.id,
        narrators: [...isnad.narrators],
        notes: isnad.notes,
        termination: isnad.termination,
      })),
      source: {
        edition: hadith.source.edition,
        page: hadith.source.page,
      },
      status: hadith.status,
      notes: hadith.notes,
    }));

  return { narrators, chapters, hadiths };
}

export function summarizeDataset(dataset: Dataset): DatasetSummary {
  return {
    narrators: dataset.narrators.length,
    chapters: dataset.chapters.length,
    hadiths: dataset.hadiths.length,
    isnads: dataset.hadiths.reduce(
      (total, hadith) => total + hadith.isnads.length,
      0,
    ),
  };
}

export function createDatasetMetadata(
  dataset: Dataset,
  sourceHash: string,
  generatedAt: string,
): DatasetMetadata {
  const summary = summarizeDataset(dataset);
  return {
    schemaVersion: PUBLISHING_SCHEMA_VERSION,
    generatorVersion: GENERATOR_VERSION,
    generatedAt,
    sourceHash,
    hadithCount: summary.hadiths,
    narratorCount: summary.narrators,
    chapterCount: summary.chapters,
    isnadCount: summary.isnads,
  };
}

/* -------------------------------------------------------------------------- */
/* Generated file schemas                                                     */
/* -------------------------------------------------------------------------- */

export const validationIssueSchema = z
  .object({
    code: z.string(),
    message: z.string(),
    path: z.string().optional(),
  })
  .strict();

const recentHadithSchema = z
  .object({
    id: z.string(),
    number: z.number().int().positive(),
    chapterId: z.string(),
    chapterName: z.string().nullable(),
    status: hadithStatusSchema,
    textPreview: z.string(),
    isnadCount: z.number().int().nonnegative(),
  })
  .strict();

export const statisticsSchema = z
  .object({
    graph: z.object({
      totalNodes: z.number().nonnegative(), totalEdges: z.number().nonnegative(), totalPaths: z.number().nonnegative(), representedNarrators: z.number().nonnegative(), representedCompanions: z.number().nonnegative(), hadithsWithMultiplePaths: z.number().nonnegative(), averageIsnadLength: z.number().nonnegative(), minimumIsnadLength: z.number().nonnegative(), maximumIsnadLength: z.number().nonnegative(),
    }).strict().optional(),
    totals: z
      .object({
        hadiths: z.number().int().nonnegative(),
        narrators: z.number().int().nonnegative(),
        chapters: z.number().int().nonnegative(),
        isnads: z.number().int().nonnegative(),
      })
      .strict(),
    statusCounts: z
      .object({
        draft: z.number().int().nonnegative(),
        reviewed: z.number().int().nonnegative(),
        verified: z.number().int().nonnegative(),
      })
      .strict(),
    recentHadiths: z.array(recentHadithSchema),
    recentNarrators: z.array(narratorSchema),
    integrity: z
      .object({
        ok: z.boolean(),
        issues: z.array(validationIssueSchema),
      })
      .strict(),
  })
  .strict();

export const datasetMetadataSchema = z
  .object({
    schemaVersion: z.number().int().positive(),
    generatorVersion: z.number().int().positive(),
    generatedAt: z.string().datetime(),
    sourceHash: z.string().regex(/^sha256:[a-f0-9]{64}$/),
    hadithCount: z.number().int().nonnegative(),
    narratorCount: z.number().int().nonnegative(),
    chapterCount: z.number().int().nonnegative(),
    isnadCount: z.number().int().nonnegative(),
  })
  .strict();

export function isValidationIssue(value: unknown): value is ValidationIssue {
  return validationIssueSchema.safeParse(value).success;
}
