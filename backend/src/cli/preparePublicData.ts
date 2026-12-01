import path from "node:path";
import { serverConfig } from "../config.js";
import { preparePublicData } from "../publishing/preparePublic.js";
import { PublishingError } from "../publishing/source.js";

async function main(): Promise<void> {
  const outputDir = path.join(serverConfig.repoRoot, "frontend", "public", "data");
  const result = await preparePublicData({
    sourceDir: serverConfig.dataDir,
    generatedDir: serverConfig.generatedDir,
    outputDir,
  });

  console.log(`Prepared public data in ${outputDir}`);
  console.log(
    `  published hadiths: ${result.publishedSummary.hadiths}, narrators: ${result.publishedSummary.narrators}, chapters: ${result.publishedSummary.chapters}, isnads: ${result.publishedSummary.isnads}`,
  );
  console.log(`  files: ${result.files.join(", ")}`);
}

main().catch((error: unknown) => {
  console.error("Public data preparation failed. No deployment assets were written.");
  if (error instanceof PublishingError) {
    console.error(error.message);
    for (const detail of error.details) console.error(`- ${detail}`);
  } else {
    console.error(error);
  }
  process.exitCode = 1;
});
