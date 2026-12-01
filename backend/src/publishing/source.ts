import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import {
  chapterSchema,
  datasetMetadataSchema,
  hadithSchema,
  narratorSchema,
  statisticsSchema,
  validateDatasetIntegrity,
  type Dataset,
  type DatasetMetadata,
  type Statistics,
} from "@shamail/shared";

export class PublishingError extends Error {
  readonly details: string[];

  constructor(message: string, details: string[] = []) {
    super(message);
    this.name = "PublishingError";
    this.details = details;
  }
}

export interface SourceInspection {
  dataset: Dataset | null;
  errors: string[];
}

const SOURCE_SCHEMAS = {
  narrators: narratorSchema.array(),
  chapters: chapterSchema.array(),
  hadiths: hadithSchema.array(),
} as const;

export type SourceCollection = keyof typeof SOURCE_SCHEMAS;

/** Lexicographic order keeps the hash stable regardless of filesystem order. */
export const SOURCE_HASH_ORDER: SourceCollection[] = [
  "chapters",
  "hadiths",
  "narrators",
];

export function sourceFilePath(sourceDir: string, collection: SourceCollection) {
  return path.join(sourceDir, `${collection}.json`);
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Reads and validates every source file without modifying anything.
 * All problems are returned together so the developer can fix them in one pass.
 */
export async function inspectSourceDataset(
  sourceDir: string,
): Promise<SourceInspection> {
  const errors: string[] = [];
  const collections: Partial<Record<SourceCollection, unknown>> = {};

  for (const collection of SOURCE_HASH_ORDER) {
    const filePath = sourceFilePath(sourceDir, collection);
    let raw: string;
    try {
      raw = await fs.readFile(filePath, "utf8");
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        errors.push(`Source file is missing: ${filePath}`);
      } else {
        errors.push(`Source file could not be read: ${filePath}: ${errorMessage(error)}`);
      }
      continue;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(raw.replace(/^\uFEFF/, ""));
    } catch (error) {
      errors.push(`Source file is not valid JSON: ${filePath}: ${errorMessage(error)}`);
      continue;
    }

    const result = SOURCE_SCHEMAS[collection].safeParse(parsed);
    if (!result.success) {
      result.error.issues.slice(0, 20).forEach((issue) => {
        errors.push(
          `Invalid ${collection}.json at ${issue.path.join(".") || "(root)"}: ${issue.message}`,
        );
      });
      if (result.error.issues.length > 20) {
        errors.push(
          `Invalid ${collection}.json: ${result.error.issues.length - 20} more issue(s) omitted.`,
        );
      }
      continue;
    }
    collections[collection] = result.data;
  }

  if (errors.length > 0) return { dataset: null, errors };

  const dataset: Dataset = {
    narrators: collections.narrators as Dataset["narrators"],
    chapters: collections.chapters as Dataset["chapters"],
    hadiths: collections.hadiths as Dataset["hadiths"],
  };

  const integrity = validateDatasetIntegrity(dataset);
  if (integrity.length > 0) {
    integrity.slice(0, 50).forEach((issue) => {
      errors.push(
        `Integrity error${issue.path ? ` at ${issue.path}` : ""}: ${issue.message}`,
      );
    });
    if (integrity.length > 50) {
      errors.push(`${integrity.length - 50} more integrity issue(s) omitted.`);
    }
  }

  return { dataset: errors.length === 0 ? dataset : null, errors };
}

export async function loadValidatedSource(sourceDir: string): Promise<Dataset> {
  const inspection = await inspectSourceDataset(sourceDir);
  if (!inspection.dataset) {
    throw new PublishingError(
      "The source dataset is invalid. Fix the following problems and run the command again.",
      inspection.errors,
    );
  }
  return inspection.dataset;
}

/**
 * Deterministic hash of the canonical source files: fixed lexicographic file
 * order, file names and a version marker included. Whitespace changes count as
 * a source change, which is intentional: committed source is canonical.
 */
export async function hashSourceFiles(sourceDir: string): Promise<string> {
  const hash = createHash("sha256");
  hash.update("shamail-atlas-source-v1\n");

  for (const collection of SOURCE_HASH_ORDER) {
    const filePath = sourceFilePath(sourceDir, collection);
    let bytes: Buffer;
    try {
      bytes = await fs.readFile(filePath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        throw new PublishingError(`Source file is missing: ${filePath}`);
      }
      throw new PublishingError(
        `Source file could not be read: ${filePath}: ${errorMessage(error)}`,
      );
    }
    hash.update(`${collection}.json\0`);
    hash.update(bytes);
    hash.update("\0");
  }

  return `sha256:${hash.digest("hex")}`;
}

export interface GeneratedFilesInspection {
  statistics: Statistics | null;
  metadata: DatasetMetadata | null;
  errors: string[];
}

async function readJsonFile(filePath: string, label: string): Promise<unknown> {
  let raw: string;
  try {
    raw = await fs.readFile(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      throw new PublishingError(`Generated file is missing: ${filePath}`);
    }
    throw new PublishingError(
      `Generated file could not be read: ${filePath}: ${errorMessage(error)}`,
    );
  }

  try {
    return JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch (error) {
    throw new PublishingError(
      `Generated file is not valid JSON (${label}): ${filePath}: ${errorMessage(error)}`,
    );
  }
}

export async function inspectGeneratedFiles(
  generatedDir: string,
): Promise<GeneratedFilesInspection> {
  const errors: string[] = [];
  let statistics: Statistics | null = null;
  let metadata: DatasetMetadata | null = null;

  try {
    const parsed = await readJsonFile(
      path.join(generatedDir, "statistics.json"),
      "statistics",
    );
    const result = statisticsSchema.safeParse(parsed);
    if (result.success) {
      statistics = result.data;
    } else {
      result.error.issues.slice(0, 20).forEach((issue) => {
        errors.push(
          `Invalid statistics.json at ${issue.path.join(".") || "(root)"}: ${issue.message}`,
        );
      });
    }
  } catch (error) {
    errors.push(errorMessage(error));
  }

  try {
    const parsed = await readJsonFile(
      path.join(generatedDir, "metadata.json"),
      "metadata",
    );
    const result = datasetMetadataSchema.safeParse(parsed);
    if (result.success) {
      metadata = result.data;
    } else {
      result.error.issues.slice(0, 20).forEach((issue) => {
        errors.push(
          `Invalid metadata.json at ${issue.path.join(".") || "(root)"}: ${issue.message}`,
        );
      });
    }
  } catch (error) {
    errors.push(errorMessage(error));
  }

  return { statistics, metadata, errors };
}
