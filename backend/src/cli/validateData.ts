import { serverConfig } from "../config.js";
import { validatePublishedData } from "../publishing/validate.js";

async function main(): Promise<void> {
  const report = await validatePublishedData({
    sourceDir: serverConfig.dataDir,
    generatedDir: serverConfig.generatedDir,
  });

  if (report.sourceSummary) {
    console.log("Source dataset:");
    console.log(
      `  narrators: ${report.sourceSummary.narrators}, chapters: ${report.sourceSummary.chapters}, hadiths: ${report.sourceSummary.hadiths}, isnads: ${report.sourceSummary.isnads}`,
    );
  }
  if (report.publishedSummary) {
    console.log("Publishable dataset:");
    console.log(
      `  narrators: ${report.publishedSummary.narrators}, chapters: ${report.publishedSummary.chapters}, hadiths: ${report.publishedSummary.hadiths}, isnads: ${report.publishedSummary.isnads}`,
    );
  }
  if (report.metadata) {
    console.log(`Generated at: ${report.metadata.generatedAt}`);
    console.log(`Source hash: ${report.metadata.sourceHash}`);
  }

  for (const warning of report.warnings) console.warn(`Warning: ${warning}`);

  if (!report.ok) {
    console.error("Data validation failed:");
    for (const error of report.errors) console.error(`- ${error}`);
    process.exitCode = 1;
    return;
  }

  console.log("Source and generated data are consistent and ready to publish.");
}

main().catch((error: unknown) => {
  console.error("Data validation failed unexpectedly:", error);
  process.exitCode = 1;
});
