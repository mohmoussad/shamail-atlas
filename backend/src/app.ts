import express, {
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from "express";
import fs from "node:fs";
import fsPromises from "node:fs/promises";
import path from "node:path";
import type { z, ZodTypeAny } from "zod";
import {
  chapterCreateSchema,
  chapterUpdateSchema,
  generationSchema,
  hadithCreateSchema,
  hadithStatusSchema,
  hadithUpdateSchema,
  matchesArabicQuery,
  narratorCreateSchema,
  narratorUpdateSchema,
} from "@shamail/shared";
import { DataStore, formatZodIssues } from "./store/jsonStore.js";
import {
  ApiError,
  DataCorruptionError,
  ValidationError,
} from "./lib/errors.js";
import {
  createNarrator,
  deleteNarrator,
  duplicateReport,
  getNarrator,
  listNarrators,
  updateNarrator,
} from "./services/narrators.js";
import {
  createChapter,
  deleteChapter,
  getChapter,
  listChapters,
  updateChapter,
} from "./services/chapters.js";
import {
  createHadith,
  deleteHadith,
  getHadith,
  listHadiths,
  updateHadith,
} from "./services/hadiths.js";
import {
  getNarratorStatistics,
  getStatistics,
} from "./services/statistics.js";
import {
  createBackup,
  exportData,
  importDataset,
  restoreBackup,
  validateImport,
} from "./services/dataManagement.js";
import { frontendDistDir, serverConfig } from "./config.js";
import { hashSourceFiles } from "./publishing/source.js";

export interface CreateAppOptions {
  dataDir: string;
  backupsDir: string;
  serveFrontend?: boolean;
}

const asyncHandler =
  (handler: (req: Request, res: Response) => Promise<void>): RequestHandler =>
  (req, res, next) => {
    handler(req, res).catch(next);
  };

export async function createApp(options: CreateAppOptions): Promise<{
  app: express.Express;
  store: DataStore;
}> {
  const store = new DataStore({
    dataDir: options.dataDir,
    backupsDir: options.backupsDir,
  });
  await store.init();

  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "50mb" }));

  const api = express.Router();

  api.get("/graph", asyncHandler(async (_req, res) => {
    try {
      const raw = await fsPromises.readFile(path.join(serverConfig.generatedDir, "admin-graph.json"), "utf8");
      const generated = JSON.parse(raw) as { sourceHash: string; graph: unknown; narrators: unknown; chapters: unknown; summary: unknown };
      const currentHash = await hashSourceFiles(options.dataDir);
      res.json({ ...generated, stale: generated.sourceHash !== currentHash });
    } catch {
      res.json({ stale: true, graph: null, narrators: [], chapters: [], summary: null });
    }
  }));

  api.get(
    "/health",
    asyncHandler(async (_req, res) => {
      const health = await store.health();
      res.status(health.status === "ok" ? 200 : 500).json(health);
    }),
  );

  api.get(
    "/statistics",
    asyncHandler(async (_req, res) => {
      res.json(await getStatistics(store));
    }),
  );

  api.get(
    "/export",
    asyncHandler(async (req, res) => {
      const collection = String(req.query.collection ?? "all");
      if (!["all", "narrators", "chapters", "hadiths"].includes(collection)) {
        throw new ValidationError("نوع التصدير غير معروف.");
      }
      const data = await exportData(store, collection);
      const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
      const fileName =
        collection === "all"
          ? `shamail-atlas-export-${stamp}.json`
          : `shamail-${collection}-${stamp}.json`;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${fileName}"`);
      res.send(`${JSON.stringify(data, null, 2)}\n`);
    }),
  );

  api.post(
    "/import/validate",
    asyncHandler(async (req, res) => {
      res.json(await validateImport(store, extractDatasetPayload(req.body)));
    }),
  );

  api.post(
    "/import",
    asyncHandler(async (req, res) => {
      if (!isConfirmed(req)) {
        throw new ValidationError(
          "يجب تأكيد الاستيراد لأنه سيستبدل البيانات الحالية بالكامل.",
          undefined,
          "CONFIRMATION_REQUIRED",
        );
      }
      const result = await importDataset(store, extractDatasetPayload(req.body));
      res.status(201).json(result);
    }),
  );

  api.post(
    "/backup",
    asyncHandler(async (_req, res) => {
      res.status(201).json(await createBackup(store));
    }),
  );

  api.get(
    "/backups",
    asyncHandler(async (_req, res) => {
      res.json(await store.listBackups());
    }),
  );

  api.post(
    "/backups/:file/restore",
    asyncHandler(async (req, res) => {
      if (!isConfirmed(req)) {
        throw new ValidationError(
          "يجب تأكيد استعادة النسخة الاحتياطية.",
          undefined,
          "CONFIRMATION_REQUIRED",
        );
      }
      res.json(await restoreBackup(store, req.params.file));
    }),
  );

  /* -------------------------------- Narrators ------------------------------- */

  api.get(
    "/narrators",
    asyncHandler(async (req, res) => {
      const query = typeof req.query.q === "string" ? req.query.q : "";
      const generation =
        typeof req.query.generation === "string" && req.query.generation
          ? parseWithSchema(generationSchema, req.query.generation)
          : null;

      let narrators = await listNarrators(store);
      if (generation) {
        narrators = narrators.filter((item) => item.generation === generation);
      }
      if (query.trim()) {
        narrators = narrators.filter(
          (item) =>
            matchesArabicQuery(item.name, query) ||
            matchesArabicQuery(item.fullName, query) ||
            item.aliases.some((alias) => matchesArabicQuery(alias, query)),
        );
      }
      res.json(narrators);
    }),
  );

  api.get(
    "/narrators/duplicates",
    asyncHandler(async (_req, res) => {
      res.json(duplicateReport(await listNarrators(store)));
    }),
  );

  api.get(
    "/narrators/:id/statistics",
    asyncHandler(async (req, res) => {
      res.json(await getNarratorStatistics(store, req.params.id));
    }),
  );

  api.get(
    "/narrators/:id",
    asyncHandler(async (req, res) => {
      res.json(await getNarrator(store, req.params.id));
    }),
  );

  api.post(
    "/narrators",
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(narratorCreateSchema, req.body);
      const narrator = await createNarrator(store, input);
      res.status(201).location(`/api/narrators/${narrator.id}`).json(narrator);
    }),
  );

  api.put(
    "/narrators/:id",
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(narratorUpdateSchema, req.body);
      res.json(await updateNarrator(store, req.params.id, input));
    }),
  );

  api.delete(
    "/narrators/:id",
    asyncHandler(async (req, res) => {
      await deleteNarrator(store, req.params.id);
      res.status(204).end();
    }),
  );

  /* -------------------------------- Chapters -------------------------------- */

  api.get(
    "/chapters",
    asyncHandler(async (req, res) => {
      const query = typeof req.query.q === "string" ? req.query.q : "";
      let chapters = await listChapters(store);
      if (query.trim()) {
        chapters = chapters.filter(
          (chapter) =>
            matchesArabicQuery(chapter.name, query) ||
            matchesArabicQuery(chapter.notes, query),
        );
      }
      res.json(chapters);
    }),
  );

  api.get(
    "/chapters/:id",
    asyncHandler(async (req, res) => {
      res.json(await getChapter(store, req.params.id));
    }),
  );

  api.post(
    "/chapters",
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(chapterCreateSchema, req.body);
      const chapter = await createChapter(store, input);
      res.status(201).location(`/api/chapters/${chapter.id}`).json(chapter);
    }),
  );

  api.put(
    "/chapters/:id",
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(chapterUpdateSchema, req.body);
      res.json(await updateChapter(store, req.params.id, input));
    }),
  );

  api.delete(
    "/chapters/:id",
    asyncHandler(async (req, res) => {
      await deleteChapter(store, req.params.id);
      res.status(204).end();
    }),
  );

  /* --------------------------------- Hadiths -------------------------------- */

  api.get(
    "/hadiths",
    asyncHandler(async (req, res) => {
      let hadiths = await listHadiths(store);

      const query = typeof req.query.q === "string" ? req.query.q : "";
      const chapterId =
        typeof req.query.chapterId === "string" ? req.query.chapterId : "";
      const narratorId =
        typeof req.query.narratorId === "string" ? req.query.narratorId : "";
      const status =
        typeof req.query.status === "string" && req.query.status
          ? parseWithSchema(hadithStatusSchema, req.query.status)
          : null;

      if (chapterId) {
        hadiths = hadiths.filter((hadith) => hadith.chapterId === chapterId);
      }
      if (status) {
        hadiths = hadiths.filter((hadith) => hadith.status === status);
      }
      if (narratorId) {
        hadiths = hadiths.filter((hadith) =>
          hadith.isnads.some((isnad) => isnad.narrators.includes(narratorId)),
        );
      }
      if (query.trim()) {
        hadiths = hadiths.filter(
          (hadith) =>
            String(hadith.number).includes(query.trim()) ||
            matchesArabicQuery(hadith.text, query) ||
            matchesArabicQuery(hadith.originalIsnadText, query) ||
            matchesArabicQuery(hadith.notes, query),
        );
      }

      hadiths = [...hadiths].sort((a, b) => a.number - b.number);
      res.json(hadiths);
    }),
  );

  api.get(
    "/hadiths/:id",
    asyncHandler(async (req, res) => {
      res.json(await getHadith(store, req.params.id));
    }),
  );

  api.post(
    "/hadiths",
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(hadithCreateSchema, req.body);
      const hadith = await createHadith(store, input);
      res.status(201).location(`/api/hadiths/${hadith.id}`).json(hadith);
    }),
  );

  api.put(
    "/hadiths/:id",
    asyncHandler(async (req, res) => {
      const input = parseWithSchema(hadithUpdateSchema, req.body);
      res.json(await updateHadith(store, req.params.id, input));
    }),
  );

  api.delete(
    "/hadiths/:id",
    asyncHandler(async (req, res) => {
      await deleteHadith(store, req.params.id);
      res.status(204).end();
    }),
  );

  api.use((_req, _res, next) => {
    next(new ApiError(404, "NOT_FOUND", "المسار المطلوب غير موجود."));
  });

  app.use("/api", api);

  if (options.serveFrontend && fs.existsSync(path.join(frontendDistDir, "index.html"))) {
    app.use(express.static(frontendDistDir));
    app.get("*", (req, res, next) => {
      if (req.path.startsWith("/api/")) {
        next();
        return;
      }
      res.sendFile(path.join(frontendDistDir, "index.html"));
    });
  }

  app.use(errorHandler);
  return { app, store };
}

function parseWithSchema<T extends ZodTypeAny>(schema: T, value: unknown) {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ValidationError("بيانات الطلب غير صالحة.", formatZodIssues(result.error));
  }
  return result.data as z.infer<T>;
}

function extractDatasetPayload(body: unknown): unknown {
  if (
    body !== null &&
    typeof body === "object" &&
    "dataset" in body &&
    (body as { dataset?: unknown }).dataset !== undefined
  ) {
    return (body as { dataset: unknown }).dataset;
  }
  if (body !== null && typeof body === "object" && "confirm" in body) {
    const { confirm: _confirm, ...rest } = body as Record<string, unknown>;
    return rest;
  }
  return body;
}

function isConfirmed(req: Request): boolean {
  const body = req.body as { confirm?: unknown } | null;
  return body?.confirm === true || req.query.confirm === "true";
}

function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (error instanceof DataCorruptionError) {
    console.error(error.message);
    res.status(500).json({
      error: {
        code: "DATA_CORRUPTED",
        message: error.message,
        details: {
          file: path.basename(error.filePath),
          details: error.details,
        },
      },
    });
    return;
  }

  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
    });
    return;
  }

  if (error instanceof SyntaxError) {
    res.status(400).json({
      error: {
        code: "INVALID_JSON",
        message: "تعذر قراءة JSON من الطلب.",
      },
    });
    return;
  }

  console.error(error);
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "حدث خطأ داخلي في الخادم.",
      details: error instanceof Error ? error.message : String(error),
    },
  });
}
