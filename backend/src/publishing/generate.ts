import {
  GENERATOR_VERSION,
  PUBLISHING_SCHEMA_VERSION,
  calculateStatistics,
  createDatasetMetadata,
  datasetMetadataSchema,
  statisticsSchema,
  summarizeDataset,
  toPublicDataset,
  buildGraphAnalytics,
  graphSchema,
  type DatasetMetadata,
  type DatasetSummary,
} from "@shamail/shared";
import {
  hashSourceFiles,
  loadValidatedSource,
  PublishingError,
} from "./source.js";
import { writeGeneratedFiles } from "./files.js";

export interface GenerateDataOptions {
  sourceDir: string;
  generatedDir: string;
  now?: Date;
}

export interface GenerateDataResult {
  metadata: DatasetMetadata;
  sourceSummary: DatasetSummary;
  publishedSummary: DatasetSummary;
  files: string[];
}

/**
 * Local-only generation. Reads the canonical source, computes the published
 * subset statistics, validates the output in memory, and only then writes.
 * No server, network or credentials are involved.
 */
export async function generateData(
  options: GenerateDataOptions,
): Promise<GenerateDataResult> {
  const dataset = await loadValidatedSource(options.sourceDir);
  const publicDataset = toPublicDataset(dataset);
  const sourceHash = await hashSourceFiles(options.sourceDir);
  const generatedAt = (options.now ?? new Date()).toISOString();

  const statistics = calculateStatistics(publicDataset);
  const graphAnalytics = buildGraphAnalytics(publicDataset);
  const adminGraphAnalytics = buildGraphAnalytics(dataset);
  if (!graphSchema.safeParse(graphAnalytics.graph).success || !graphSchema.safeParse(adminGraphAnalytics.graph).success) {
    throw new PublishingError("Generated graph does not match its schema; nothing was written.");
  }
  const metadata = createDatasetMetadata(publicDataset, sourceHash, generatedAt);

  const statisticsResult = statisticsSchema.safeParse(statistics);
  if (!statisticsResult.success) {
    throw new PublishingError(
      "Generated statistics do not match the expected schema; nothing was written.",
      statisticsResult.error.issues.map(
        (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
      ),
    );
  }

  const metadataResult = datasetMetadataSchema.safeParse(metadata);
  if (!metadataResult.success) {
    throw new PublishingError(
      "Generated metadata does not match the expected schema; nothing was written.",
      metadataResult.error.issues.map(
        (issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`,
      ),
    );
  }

  if (
    metadata.schemaVersion !== PUBLISHING_SCHEMA_VERSION ||
    metadata.generatorVersion !== GENERATOR_VERSION
  ) {
    throw new PublishingError(
      "Generated version fields are inconsistent with the running generator.",
    );
  }

  await writeGeneratedFiles(options.generatedDir, [
    { fileName: "statistics.json", value: statisticsResult.data },
    { fileName: "metadata.json", value: metadataResult.data },
    { fileName: "graph.json", value: graphAnalytics.graph },
    { fileName: "narrator-statistics.json", value: graphAnalytics.narrators },
    { fileName: "chapter-statistics.json", value: graphAnalytics.chapters },
    { fileName: "admin-graph.json", value: { sourceHash, ...adminGraphAnalytics } },
  ]);

  return {
    metadata,
    sourceSummary: summarizeDataset(dataset),
    publishedSummary: summarizeDataset(publicDataset),
    files: ["statistics.json", "metadata.json", "graph.json", "narrator-statistics.json", "chapter-statistics.json", "admin-graph.json"],
  };
}
