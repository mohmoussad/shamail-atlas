import fs from "node:fs/promises";
import path from "node:path";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Dataset } from "@shamail/shared";
import { writeJsonAtomic } from "../lib/atomicFile.js";
import {
  cleanupTestContexts,
  createChapterViaApi,
  createHadithViaApi,
  createNarratorViaApi,
  createTestContext,
  makeNarrator,
} from "../test/helpers.js";

afterEach(async () => {
  await cleanupTestContexts();
});

describe("JSON persistence", () => {
  it("creates missing data and backup files on startup", async () => {
    const context = await createTestContext();

    for (const collection of ["narrators", "chapters", "hadiths"]) {
      const content = await fs.readFile(
        path.join(context.dataDir, `${collection}.json`),
        "utf8",
      );
      expect(content).toBe("[]\n");
    }

    const backups = await fs.readdir(context.backupsDir);
    expect(backups).toEqual([]);
  });

  it("persists data and survives application restart", async () => {
    const context = await createTestContext();
    const narrator = await createNarratorViaApi(context.app, {
      name: "أبو هريرة",
      fullName: "عبد الرحمن بن صخر الدوسي",
      generation: "companion",
    });
    const chapter = await createChapterViaApi(context.app, 1, "باب الاختبار");
    const hadith = await createHadithViaApi(context.app, {
      number: 1,
      chapterId: chapter.id,
      text: "نص تجريبي",
      status: "draft",
      isnads: [
        {
          narrators: [narrator.id],
          notes: "طريق أول",
          termination: "companion",
        },
      ],
    });

    expect(hadith.isnads[0].id).toMatch(/^h001-i01$/);
    const raw = await fs.readFile(
      path.join(context.dataDir, "hadiths.json"),
      "utf8",
    );
    expect(raw).toContain("\n  ");
    expect(raw).toContain("نص تجريبي");

    const restarted = await createTestContext({
      root: context.root,
      dataDir: context.dataDir,
      backupsDir: context.backupsDir,
    });

    const narrators = await request(restarted.app).get("/api/narrators").expect(200);
    expect(narrators.body).toHaveLength(1);
    expect(narrators.body[0].name).toBe("أبو هريرة");

    const hadiths = await request(restarted.app).get("/api/hadiths").expect(200);
    expect(hadiths.body).toHaveLength(1);
    expect(hadiths.body[0].isnads[0].narrators).toEqual([narrator.id]);
    expect(hadiths.body[0].isnads[0].notes).toBe("طريق أول");
  });

  it("serializes concurrent mutations without lost writes", async () => {
    const context = await createTestContext();

    const responses = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        request(context.app)
          .post("/api/chapters")
          .send({ number: index + 1, name: `باب ${index + 1}` }),
      ),
    );

    expect(responses.every((response) => response.status === 201)).toBe(true);
    const chapters = await request(context.app).get("/api/chapters").expect(200);
    expect(chapters.body).toHaveLength(20);
    expect(new Set(chapters.body.map((chapter: { id: string }) => chapter.id)).size).toBe(20);

    const entries = await fs.readdir(context.dataDir);
    expect(entries.filter((entry) => entry.includes(".tmp"))).toEqual([]);

    const raw = await fs.readFile(path.join(context.dataDir, "chapters.json"), "utf8");
    expect(() => JSON.parse(raw)).not.toThrow();
  });

  it("replaces files through a temporary file and cleans temp files", async () => {
    const context = await createTestContext();
    const target = path.join(context.dataDir, "atomic-test.json");

    await writeJsonAtomic(target, { first: "قيمة", count: 1 });
    await writeJsonAtomic(target, { first: "قيمة معدلة", count: 2, items: [1, 2, 3] });

    const raw = await fs.readFile(target, "utf8");
    expect(JSON.parse(raw)).toEqual({
      first: "قيمة معدلة",
      count: 2,
      items: [1, 2, 3],
    });
    const entries = await fs.readdir(context.dataDir);
    expect(entries.filter((entry) => entry.includes(".tmp"))).toEqual([]);
  });

  it("reports corrupted JSON without overwriting or resetting it", async () => {
    const context = await createTestContext();
    const filePath = path.join(context.dataDir, "narrators.json");
    const corrupted = "{ this is not valid JSON";
    await fs.writeFile(filePath, corrupted, "utf8");

    const response = await request(context.app).get("/api/narrators").expect(500);
    expect(response.body.error.code).toBe("DATA_CORRUPTED");
    expect(response.body.error.message).toContain("narrators.json");

    const health = await request(context.app).get("/api/health").expect(500);
    expect(health.body.status).toBe("degraded");
    expect(health.body.files.narrators.valid).toBe(false);

    const afterRead = await fs.readFile(filePath, "utf8");
    expect(afterRead).toBe(corrupted);

    const imported = await request(context.app)
      .post("/api/import")
      .send({ dataset: { narrators: [], chapters: [], hadiths: [] }, confirm: true })
      .expect(500);
    expect(imported.body.error.code).toBe("DATA_CORRUPTED");
    expect(await fs.readFile(filePath, "utf8")).toBe(corrupted);
  });

  it("rolls back a failed dataset replacement to the previous data", async () => {
    const context = await createTestContext();
    const narrator = await createNarratorViaApi(context.app, { name: "راوٍ أصلي" });
    const chapter = await createChapterViaApi(context.app, 1);

    const previous = await context.store.readAll();
    const replacement: Dataset = {
      ...previous,
      narrators: [
        ...previous.narrators,
        makeNarrator("n999", "راوٍ بديل"),
      ],
      chapters: previous.chapters,
      hadiths: previous.hadiths,
    };

    const originalWrite = context.store.writeCollection.bind(context.store);
    let chapterAttempts = 0;
    const spy = vi
      .spyOn(context.store, "writeCollection")
      .mockImplementation((async (collection: string, items: unknown) => {
        if (collection === "chapters" && chapterAttempts === 0) {
          chapterAttempts += 1;
          throw new Error("simulated write failure");
        }
        return originalWrite(collection as never, items as never);
      }) as typeof context.store.writeCollection);

    await expect(context.store.replaceDataset(replacement)).rejects.toThrow(
      /فشل الاستيراد وتمت استعادة البيانات السابقة/,
    );
    spy.mockRestore();

    const restored = await context.store.readAll();
    expect(restored.narrators.map((item) => item.id)).toEqual([narrator.id]);
    expect(restored.chapters.map((item) => item.id)).toEqual([chapter.id]);
    expect(restored.hadiths).toEqual([]);

    const backups = await fs.readdir(context.backupsDir);
    expect(backups).toHaveLength(1);
  });
});
