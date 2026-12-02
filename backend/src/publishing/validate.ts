import { isDeepStrictEqual } from "node:util";
import fs from "node:fs/promises";
import path from "node:path";
import {
  GENERATOR_VERSION,
  PUBLISHING_SCHEMA_VERSION,
  calculateStatistics,
  buildGraphAnalytics,
  graphSchema,
  summarizeDataset,
  toPublicDataset,
  type Dataset,
  type DatasetMetadata,
  type DatasetSummary,
  type Statistics,
} from "@shamail/shared";
import {
  hashSourceFiles,
  inspectGeneratedFiles,
  inspectSourceDataset,
  PublishingError,
} from "./source.js";

export interface ValidateDataOptions {
  sourceDir: string;
  generatedDir: string;
}

export interface DataValidationReport {
  ok: boolean;
  errors: string[];
  warnings: string[];
  source?: Dataset;
  publicDataset?: Dataset;
  statistics?: Statistics;
  metadata?: DatasetMetadata;
  sourceSummary?: DatasetSummary;
  publishedSummary?: DatasetSummary;
}

const REGENERATE_HINT =
  "Run `npm run generate:data`, review the change, and commit data/generated together with the source.";

/**
 * Read-only consistency check between canonical source and committed generated
 * files. It never regenerates, repairs or writes anything.
 */
export async function validatePublishedData(
  options: ValidateDataOptions,
): Promise<DataValidationReport> {
  const errors: string[] = [];
  const warnings: string[] = [];

  const sourceInspection = await inspectSourceDataset(options.sourceDir);
  if (!sourceInspection.dataset) {
    return {
      ok: false,
      errors: sourceInspection.errors,
      warnings,
    };
  }

  const dataset = sourceInspection.dataset;
  const publicDataset = toPublicDataset(dataset);
  const sourceSummary = summarizeDataset(dataset);
  const publishedSummary = summarizeDataset(publicDataset);

  const generatedInspection = await inspectGeneratedFiles(options.generatedDir);
  errors.push(...generatedInspection.errors);

  if (generatedInspection.metadata) {
    const metadata = generatedInspection.metadata;
    if (metadata.schemaVersion !== PUBLISHING_SCHEMA_VERSION) {
      errors.push(
        `Unsupported generated-data schema version: ${metadata.schemaVersion} (expected ${PUBLISHING_SCHEMA_VERSION}). ${REGENERATE_HINT}`,
      );
    }
    if (metadata.generatorVersion !== GENERATOR_VERSION) {
      errors.push(
        `Generated data was produced by generator version ${metadata.generatorVersion}, but this checkout supports ${GENERATOR_VERSION}. ${REGENERATE_HINT}`,
      );
    }

    let sourceHash: string | null = null;
    try {
      sourceHash = await hashSourceFiles(options.sourceDir);
    } catch (error) {
      errors.push(
        error instanceof PublishingError
          ? error.message
          : `Could not hash source data: ${String(error)}`,
      );
    }

    if (sourceHash && metadata.sourceHash !== sourceHash) {
      errors.push(
        `The source dataset changed after the last generation (stored ${metadata.sourceHash}, current ${sourceHash}). ${REGENERATE_HINT}`,
      );
    }

    const expectedCounts = {
      hadithCount: publishedSummary.hadiths,
      narratorCount: publishedSummary.narrators,
      chapterCount: publishedSummary.chapters,
      isnadCount: publishedSummary.isnads,
    };
    const mismatched = (
      Object.keys(expectedCounts) as Array<keyof typeof expectedCounts>
    ).filter((key) => metadata[key] !== expectedCounts[key]);
    if (mismatched.length > 0) {
      errors.push(
        `Generated metadata counts do not match the publishable source dataset (${mismatched
          .map((key) => `${key}: ${metadata[key]} != ${expectedCounts[key]}`)
          .join(", ")}). ${REGENERATE_HINT}`,
      );
    }
  }

  if (generatedInspection.statistics) {
    const expected = calculateStatistics(publicDataset);
    if (!isDeepStrictEqual(generatedInspection.statistics, expected)) {
      errors.push(
        `Generated statistics are inconsistent with the publishable source dataset. ${REGENERATE_HINT}`,
      );
    }
  }

  const expectedGraph = buildGraphAnalytics(publicDataset);
  for (const [fileName, expected] of [
    ["graph.json", expectedGraph.graph],
    ["narrator-statistics.json", expectedGraph.narrators],
    ["chapter-statistics.json", expectedGraph.chapters],
  ] as const) {
    try {
      const actual = JSON.parse(await fs.readFile(path.join(options.generatedDir, fileName), "utf8")) as unknown;
      if (fileName === "graph.json" && !graphSchema.safeParse(actual).success) {
        errors.push(`Generated graph.json has an unsupported or invalid graph schema. ${REGENERATE_HINT}`);
        continue;
      }
      if (!isDeepStrictEqual(actual, expected)) errors.push(`Generated ${fileName} is inconsistent with the publishable source dataset. ${REGENERATE_HINT}`);
    } catch (error) {
      errors.push(`Generated ${fileName} is missing or invalid: ${String(error)}`);
    }
  }

  if (publicDataset.hadiths.length !== dataset.hadiths.length) {
    warnings.push(
      `${dataset.hadiths.length - publicDataset.hadiths.length} draft hadith(s) will be excluded from the public site; statistics cover ${publicDataset.hadiths.length} published hadith(s).`,
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    source: dataset,
    publicDataset,
    statistics: generatedInspection.statistics ?? undefined,
    metadata: generatedInspection.metadata ?? undefined,
    sourceSummary,
    publishedSummary,
  };
}
