import path from "node:path";
import { fileURLToPath } from "node:url";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));

/** Works for both backend/src (tsx) and backend/dist (compiled). */
export const repoRoot = path.resolve(moduleDir, "../..");

/** Canonical, manually maintained source records. */
export const defaultDataDir = path.join(repoRoot, "data", "source");
/** Derived, committed analytical files consumed by the public build. */
export const defaultGeneratedDir = path.join(repoRoot, "data", "generated");
export const defaultBackupsDir = path.join(repoRoot, "backups");
export const frontendDistDir = path.join(repoRoot, "frontend", "dist");
export const frontendPublicDataDir = path.join(
  repoRoot,
  "frontend",
  "public",
  "data",
);

export const serverConfig = {
  host: process.env.HOST ?? "127.0.0.1",
  port: Number(process.env.PORT ?? 4000),
  repoRoot,
  dataDir: process.env.SHAMAIL_DATA_DIR
    ? path.resolve(process.env.SHAMAIL_DATA_DIR)
    : defaultDataDir,
  generatedDir: process.env.SHAMAIL_GENERATED_DIR
    ? path.resolve(process.env.SHAMAIL_GENERATED_DIR)
    : defaultGeneratedDir,
  backupsDir: process.env.SHAMAIL_BACKUPS_DIR
    ? path.resolve(process.env.SHAMAIL_BACKUPS_DIR)
    : defaultBackupsDir,
};
