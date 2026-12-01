import { serverConfig } from "../config.js";
import { migrateLegacySourceFiles } from "../publishing/files.js";
import { generateData } from "../publishing/generate.js";
import { PublishingError } from "../publishing/source.js";

async function main(): Promise<void> {
  const migrated = await migrateLegacySourceFiles(serverConfig.dataDir);
  if (migrated.length > 0) {
    console.log(`Migrated legacy data files into ${serverConfig.dataDir}: ${migrated.join(", ")}`);
  }

  const result = await generateData({
    sourceDir: serverConfig.dataDir,
    generatedDir: serverConfig.generatedDir,
  });

  console.log("Source dataset:");
  console.log(
    `  narrators: ${result.sourceSummary.narrators}, chapters: ${result.sourceSummary.chapters}, hadiths: ${result.sourceSummary.hadiths}, isnads: ${result.sourceSummary.isnads}`,
  );
  console.log("Publishable dataset (drafts excluded):");
  console.log(
    `  narrators: ${result.publishedSummary.narrators}, chapters: ${result.publishedSummary.chapters}, hadiths: ${result.publishedSummary.hadiths}, isnads: ${result.publishedSummary.isnads}`,
  );
  console.log(`Source hash: ${result.metadata.sourceHash}`);
  console.log(`Wrote: ${result.files.join(", ")} in ${serverConfig.generatedDir}`);
}

main().catch((error: unknown) => {
  console.error("Data generation failed. Existing generated files were not replaced.");
  if (error instanceof PublishingError) {
    console.error(error.message);
    for (const detail of error.details) console.error(`- ${detail}`);
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});
