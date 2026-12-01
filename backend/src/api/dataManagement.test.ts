import fs from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import type { Dataset } from "@shamail/shared";
import {
  cleanupTestContexts,
  createChapterViaApi,
  createHadithViaApi,
  createNarratorViaApi,
  createTestContext,
  makeChapter,
  makeDataset,
  makeHadith,
  makeNarrator,
} from "../test/helpers.js";

afterEach(async () => {
  await cleanupTestContexts();
});

function replacementDataset(): Dataset {
  return makeDataset({
    narrators: [
      makeNarrator("n100", "راوٍ بديل أول"),
      makeNarrator("n101", "راوٍ بديل ثانٍ", { generation: "companion" }),
    ],
    chapters: [makeChapter("ch100", 5, "باب بديل")],
    hadiths: [
      makeHadith(
        "h100",
        50,
        "ch100",
        [{ id: "h100-i01", narrators: ["n100", "n101"] }],
        "reviewed",
      ),
    ],
  });
}

async function seedOriginalData(
  app: Parameters<typeof createNarratorViaApi>[0],
): Promise<{ narratorId: string; chapterId: string; hadithId: string }> {
  const narrator = await createNarratorViaApi(app, { name: "راوٍ أصلي" });
  const chapter = await createChapterViaApi(app, 1, "باب أصلي");
  const hadith = await createHadithViaApi(app, {
    number: 1,
    chapterId: chapter.id,
    text: "نص أصلي",
    isnads: [{ narrators: [narrator.id] }],
  });
  return { narratorId: narrator.id, chapterId: chapter.id, hadithId: hadith.id };
}

describe("Export and import", () => {
  it("exports a full dataset and individual collections", async () => {
    const { app } = await createTestContext();
    const seeded = await seedOriginalData(app);

    const full = await request(app).get("/api/export").expect(200);
    expect(full.headers["content-disposition"]).toContain("attachment");
    expect(full.body.format).toBe("shamail-atlas-dataset");
    expect(full.body.version).toBe(1);
    expect(full.body.exportedAt).toEqual(expect.any(String));
    expect(full.body.narrators).toHaveLength(1);
    expect(full.body.chapters).toHaveLength(1);
    expect(full.body.hadiths).toHaveLength(1);
    expect(full.body.hadiths[0].id).toBe(seeded.hadithId);

    const narrators = await request(app)
      .get("/api/export?collection=narrators")
      .expect(200);
    expect(Array.isArray(narrators.body)).toBe(true);
    expect(narrators.body).toHaveLength(1);

    const chapters = await request(app)
      .get("/api/export?collection=chapters")
      .expect(200);
    expect(chapters.body).toHaveLength(1);

    const hadiths = await request(app)
      .get("/api/export?collection=hadiths")
      .expect(200);
    expect(hadiths.body).toHaveLength(1);

    await request(app).get("/api/export?collection=unknown").expect(400);
  });

  it("validates an import preview, requires confirmation and replaces data with a backup", async () => {
    const { app, backupsDir } = await createTestContext();
    const original = await seedOriginalData(app);
    const replacement = replacementDataset();

    const preview = await request(app)
      .post("/api/import/validate")
      .send({ dataset: replacement })
      .expect(200);
    expect(preview.body.valid).toBe(true);
    expect(preview.body.summary).toEqual({
      narrators: 2,
      chapters: 1,
      hadiths: 1,
      isnads: 1,
    });

    const unconfirmed = await request(app)
      .post("/api/import")
      .send({ dataset: replacement })
      .expect(400);
    expect(unconfirmed.body.error.code).toBe("CONFIRMATION_REQUIRED");

    const stillOriginal = await request(app).get("/api/hadiths").expect(200);
    expect(stillOriginal.body[0].id).toBe(original.hadithId);

    const imported = await request(app)
      .post("/api/import")
      .send({ dataset: replacement, confirm: true })
      .expect(201);
    expect(imported.body.summary).toEqual({
      narrators: 2,
      chapters: 1,
      hadiths: 1,
      isnads: 1,
    });
    expect(imported.body.backupFile).toMatch(/^shamail-backup-.*\.json$/);

    const hadiths = await request(app).get("/api/hadiths").expect(200);
    expect(hadiths.body).toHaveLength(1);
    expect(hadiths.body[0].id).toBe("h100");

    const narrators = await request(app).get("/api/narrators").expect(200);
    expect(narrators.body.map((item: { id: string }) => item.id)).toEqual([
      "n100",
      "n101",
    ]);

    const backupPath = path.join(backupsDir, imported.body.backupFile);
    const backup = JSON.parse(await fs.readFile(backupPath, "utf8"));
    expect(backup.narrators).toHaveLength(1);
    expect(backup.narrators[0].id).toBe(original.narratorId);
    expect(backup.hadiths[0].id).toBe(original.hadithId);

    const backups = await request(app).get("/api/backups").expect(200);
    expect(backups.body.some((item: { file: string }) => item.file === imported.body.backupFile)).toBe(true);
  });

  it("rejects an invalid dataset without partially modifying existing data", async () => {
    const { app, backupsDir } = await createTestContext();
    const original = await seedOriginalData(app);

    const invalid = makeDataset({
      narrators: [makeNarrator("n200", "راوٍ")],
      chapters: [makeChapter("ch200", 2)],
      hadiths: [
        makeHadith("h200", 20, "ch-missing", [
          { id: "h200-i01", narrators: ["n-missing"] },
        ]),
        makeHadith("h201", 21, "ch200", [], "verified"),
      ],
    });

    const preview = await request(app)
      .post("/api/import/validate")
      .send({ dataset: invalid })
      .expect(200);
    expect(preview.body.valid).toBe(false);
    const codes = preview.body.errors.map((issue: { code: string }) => issue.code);
    expect(codes).toContain("MISSING_CHAPTER");
    expect(codes).toContain("MISSING_NARRATOR");
    expect(codes).toContain("VERIFIED_WITHOUT_ISNAD");

    const failed = await request(app)
      .post("/api/import")
      .send({ dataset: invalid, confirm: true })
      .expect(400);
    expect(failed.body.error.code).toBe("VALIDATION_ERROR");

    const hadiths = await request(app).get("/api/hadiths").expect(200);
    expect(hadiths.body).toHaveLength(1);
    expect(hadiths.body[0].id).toBe(original.hadithId);

    const backups = await fs.readdir(backupsDir);
    expect(backups).toEqual([]);
  });

  it("detects duplicate entity IDs, numbers and Isnad IDs during import validation", async () => {
    const { app } = await createTestContext();

    const duplicateDataset = makeDataset({
      narrators: [makeNarrator("n1", "أ"), makeNarrator("n1", "ب")],
      chapters: [makeChapter("ch1", 1), makeChapter("ch2", 1)],
      hadiths: [
        makeHadith("h1", 1, "ch1", [{ id: "same-isnad", narrators: ["n1"] }]),
        makeHadith("h2", 1, "ch2", [{ id: "same-isnad", narrators: ["n1"] }]),
      ],
    });

    const preview = await request(app)
      .post("/api/import/validate")
      .send({ dataset: duplicateDataset })
      .expect(200);
    expect(preview.body.valid).toBe(false);
    const codes = preview.body.errors.map((issue: { code: string }) => issue.code);
    expect(codes).toContain("DUPLICATE_ID");
    expect(codes).toContain("DUPLICATE_CHAPTER_NUMBER");
    expect(codes).toContain("DUPLICATE_HADITH_NUMBER");
    expect(codes).toContain("DUPLICATE_ISNAD_ID");
  });

  it("rejects structurally malformed import payloads", async () => {
    const { app } = await createTestContext();

    const preview = await request(app)
      .post("/api/import/validate")
      .send({ dataset: { narrators: [{ id: "n1" }], chapters: [], hadiths: [] } })
      .expect(200);
    expect(preview.body.valid).toBe(false);
    expect(preview.body.errors.length).toBeGreaterThan(0);

    const malformedJson = await request(app)
      .post("/api/import")
      .set("Content-Type", "application/json")
      .send("{not-json")
      .expect(400);
    expect(malformedJson.body.error.code).toBe("INVALID_JSON");
  });
});

describe("Backups and restore", () => {
  it("creates timestamped backups outside data files and restores them", async () => {
    const { app, dataDir, backupsDir } = await createTestContext();
    const original = await seedOriginalData(app);

    const created = await request(app).post("/api/backup").expect(201);
    expect(created.body.file).toMatch(/^shamail-backup-.*\.json$/);
    expect(path.dirname(path.join(backupsDir, created.body.file))).toBe(backupsDir);
    expect(backupsDir.startsWith(dataDir)).toBe(false);

    await createNarratorViaApi(app, { name: "راوٍ أضيف بعد النسخة" });
    const beforeRestore = await request(app).get("/api/narrators").expect(200);
    expect(beforeRestore.body).toHaveLength(2);

    const unconfirmed = await request(app)
      .post(`/api/backups/${created.body.file}/restore`)
      .send({})
      .expect(400);
    expect(unconfirmed.body.error.code).toBe("CONFIRMATION_REQUIRED");

    const restored = await request(app)
      .post(`/api/backups/${encodeURIComponent(created.body.file)}/restore`)
      .send({ confirm: true })
      .expect(200);
    expect(restored.body.restoredFrom).toBe(created.body.file);
    expect(restored.body.summary).toEqual({
      narrators: 1,
      chapters: 1,
      hadiths: 1,
      isnads: 1,
    });

    const narrators = await request(app).get("/api/narrators").expect(200);
    expect(narrators.body).toHaveLength(1);
    expect(narrators.body[0].id).toBe(original.narratorId);

    const backups = await request(app).get("/api/backups").expect(200);
    expect(backups.body.length).toBeGreaterThanOrEqual(2);
    expect(backups.body[0].file).toMatch(/^shamail-backup-/);

    const traversal = await request(app)
      .post("/api/backups/..%2Fdata%2Fnarrators.json/restore")
      .send({ confirm: true })
      .expect(400);
    expect(traversal.body.error.code).toBe("INVALID_BACKUP_NAME");
  });

  it("returns a clear error when a backup does not exist", async () => {
    const { app } = await createTestContext();
    const response = await request(app)
      .post("/api/backups/shamail-backup-missing.json/restore")
      .send({ confirm: true })
      .expect(404);
    expect(response.body.error.code).toBe("BACKUP_NOT_FOUND");
  });
});
