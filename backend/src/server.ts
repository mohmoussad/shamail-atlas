import { createApp } from "./app.js";
import { serverConfig } from "./config.js";
import { migrateLegacySourceFiles } from "./publishing/files.js";

async function main(): Promise<void> {
  const migrated = await migrateLegacySourceFiles(serverConfig.dataDir);
  if (migrated.length > 0) {
    console.log(
      `Migrated legacy data files into ${serverConfig.dataDir}: ${migrated.join(", ")}`,
    );
  }

  const { app, store } = await createApp({
    dataDir: serverConfig.dataDir,
    backupsDir: serverConfig.backupsDir,
    serveFrontend: true,
  });

  const health = await store.health();
  if (health.status === "degraded") {
    console.error(
      "\n⚠️  توجد ملفات بيانات غير صالحة. لن يتم استبدالها تلقائيًا. راجع الحالة عبر /api/health.",
    );
    for (const [collection, status] of Object.entries(health.files)) {
      if (!status.valid) {
        console.error(`- ${collection}: ${status.error ?? "ملف غير صالح"}`);
      }
    }
  }

  app.listen(serverConfig.port, serverConfig.host, () => {
    console.log(
      `Shamail Atlas API listening on http://${serverConfig.host}:${serverConfig.port}`,
    );
    console.log(`Data directory: ${serverConfig.dataDir}`);
    console.log(`Backups directory: ${serverConfig.backupsDir}`);
  });
}

main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exitCode = 1;
});
