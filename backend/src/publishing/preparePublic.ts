import fs from "node:fs/promises";
import path from "node:path";
import {
  PUBLIC_DATA_FILES,
  type DatasetSummary,
} from "@shamail/shared";
import { writeJsonAtomic } from "../lib/atomicFile.js";
import { PublishingError } from "./source.js";
import { validatePublishedData } from "./validate.js";

export interface PreparePublicDataOptions {
  sourceDir: string;
  generatedDir: string;
  outputDir: string;
}

export interface PreparePublicDataResult {
  files: string[];
  publishedSummary: DatasetSummary;
}

/**
 * Prepares the exact JSON assets served by the public site.
 *
 * The output directory is cleaned first so obsolete files cannot survive a
 * deployment. Only the explicit allowlist below is written: canonical source
 * collections (with drafts filtered out) and the committed generated files.
 */
export async function preparePublicData(
  options: PreparePublicDataOptions,
): Promise<PreparePublicDataResult> {
  const report = await validatePublishedData({
    sourceDir: options.sourceDir,
    generatedDir: options.generatedDir,
  });

  if (!report.ok || !report.publicDataset || !report.publishedSummary) {
    throw new PublishingError(
      "Committed data cannot be published. Fix the reported problems and run `npm run generate:data` if the generated data is stale.",
      report.errors,
    );
  }

  const outputDir = path.resolve(options.outputDir);
  await fs.rm(outputDir, { recursive: true, force: true });
  await fs.mkdir(outputDir, { recursive: true });

  const publicDataset = report.publicDataset;
  await writeJsonAtomic(path.join(outputDir, "narrators.json"), publicDataset.narrators);
  await writeJsonAtomic(path.join(outputDir, "chapters.json"), publicDataset.chapters);
  await writeJsonAtomic(path.join(outputDir, "hadiths.json"), publicDataset.hadiths);

  for (const fileName of ["statistics.json", "metadata.json", "graph.json", "narrator-statistics.json", "chapter-statistics.json"]) {
    await fs.copyFile(
      path.join(options.generatedDir, fileName),
      path.join(outputDir, fileName),
    );
  }

  const entries = await fs.readdir(outputDir);
  const unexpected = entries.filter(
    (entry) => !(PUBLIC_DATA_FILES as readonly string[]).includes(entry),
  );
  if (unexpected.length > 0) {
    throw new PublishingError(
      "Unexpected files were found in the prepared public data directory.",
      unexpected,
    );
  }

  return {
    files: [...PUBLIC_DATA_FILES],
    publishedSummary: report.publishedSummary,
  };
}
