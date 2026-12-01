import path from "node:path";
import { serverConfig } from "../config.js";
import { verifyPublicArtifact } from "../publishing/verifyArtifact.js";

const distDir = path.join(serverConfig.repoRoot, "frontend", "dist");
verifyPublicArtifact(distDir).then(
  (files) => console.log(`Verified ${files.length} approved public artifact files in ${distDir}`),
  (error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  },
);
