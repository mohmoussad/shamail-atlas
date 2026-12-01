import request from "supertest";
import { afterEach, describe, expect, it } from "vitest";
import {
  cleanupTestContexts,
  createChapterViaApi,
  createHadithViaApi,
  createNarratorViaApi,
  createTestContext,
} from "../test/helpers.js";

afterEach(async () => {
  await cleanupTestContexts();
});

describe("Narrator API", () => {
  it("creates, reads, updates and deletes an unused narrator", async () => {
    const { app } = await createTestContext();

    const created = await request(app)
      .post("/api/narrators")
      .send({ name: "أبو هريرة" })
      .expect(201);

    expect(created.headers.location).toBe(`/api/narrators/${created.body.id}`);
    expect(created.body.id).toMatch(/^n001$/);
    expect(created.body).toMatchObject({
      name: "أبو هريرة",
      fullName: "",
      aliases: [],
      generation: "unknown",
      tabaqa: null,
      birthYear: null,
      deathYear: null,
      residence: [],
      biography: "",
      references: [],
      notes: "",
    });

    const fetched = await request(app)
      .get(`/api/narrators/${created.body.id}`)
      .expect(200);
    expect(fetched.body.name).toBe("أبو هريرة");

    const updated = await request(app)
      .put(`/api/narrators/${created.body.id}`)
      .send({
        fullName: "عبد الرحمن بن صخر الدوسي",
        generation: "companion",
        aliases: ["أبو هريرة", "أبو زرعة"],
        deathYear: 57,
        residence: ["المدينة"],
      })
      .expect(200);

    expect(updated.body.id).toBe(created.body.id);
    expect(updated.body.fullName).toBe("عبد الرحمن بن صخر الدوسي");
    expect(updated.body.generation).toBe("companion");
    expect(updated.body.aliases).toEqual(["أبو هريرة", "أبو زرعة"]);
    expect(updated.body.deathYear).toBe(57);

    await request(app).delete(`/api/narrators/${created.body.id}`).expect(204);
    await request(app).get(`/api/narrators/${created.body.id}`).expect(404);
  });

  it("allows multiple narrators with the same name and generates unique IDs", async () => {
    const { app } = await createTestContext();
    const first = await createNarratorViaApi(app, { name: "محمد" });
    const second = await createNarratorViaApi(app, { name: "محمد" });

    expect(first.id).not.toBe(second.id);
    expect(first.name).toBe(second.name);

    const list = await request(app).get("/api/narrators").expect(200);
    expect(list.body).toHaveLength(2);
  });

  it("validates narrator payloads", async () => {
    const { app } = await createTestContext();

    await request(app).post("/api/narrators").send({ name: "" }).expect(400);
    await request(app)
      .post("/api/narrators")
      .send({ name: "راوٍ", generation: "made_up" })
      .expect(400);
    await request(app)
      .post("/api/narrators")
      .send({ name: "راوٍ", deathYear: "57" })
      .expect(400);

    const narrator = await createNarratorViaApi(app, { name: "راوٍ" });
    await request(app)
      .put(`/api/narrators/${narrator.id}`)
      .send({ generation: "invalid" })
      .expect(400);
    await request(app)
      .put(`/api/narrators/${narrator.id}`)
      .send({ aliases: [""] })
      .expect(400);
  });

  it("prevents deletion of a narrator referenced by an isnad", async () => {
    const { app } = await createTestContext();
    const narrator = await createNarratorViaApi(app, { name: "راوٍ مرتبط" });
    const chapter = await createChapterViaApi(app, 1);
    await createHadithViaApi(app, {
      number: 1,
      chapterId: chapter.id,
      isnads: [{ narrators: [narrator.id] }],
    });

    const response = await request(app)
      .delete(`/api/narrators/${narrator.id}`)
      .expect(409);
    expect(response.body.error.code).toBe("NARRATOR_IN_USE");

    const list = await request(app).get("/api/narrators").expect(200);
    expect(list.body).toHaveLength(1);
  });

  it("searches narrators with Arabic normalization and filters by generation", async () => {
    const { app } = await createTestContext();
    await createNarratorViaApi(app, {
      name: "أبو هُرَيْرَة",
      generation: "companion",
      aliases: ["أبو زرعة"],
    });
    await createNarratorViaApi(app, {
      name: "مالك بن أنس",
      generation: "tabii",
      fullName: "مالك بن أنس الأصبحي",
    });

    const byAlef = await request(app).get("/api/narrators?q=ابو هريره").expect(200);
    expect(byAlef.body).toHaveLength(1);
    expect(byAlef.body[0].name).toBe("أبو هُرَيْرَة");

    const byAlias = await request(app).get("/api/narrators?q=زرعه").expect(200);
    expect(byAlias.body).toHaveLength(1);

    const byFullName = await request(app)
      .get("/api/narrators?q=الأصبحي")
      .expect(200);
    expect(byFullName.body).toHaveLength(1);

    const byGeneration = await request(app)
      .get("/api/narrators?generation=companion")
      .expect(200);
    expect(byGeneration.body).toHaveLength(1);
    expect(byGeneration.body[0].generation).toBe("companion");

    const stored = await request(app).get("/api/narrators").expect(200);
    expect(stored.body[0].name).toBe("أبو هُرَيْرَة");
  });

  it("reports potential duplicate narrators without merging them", async () => {
    const { app } = await createTestContext();
    const first = await createNarratorViaApi(app, { name: "أبو هريرة" });
    const second = await createNarratorViaApi(app, { name: "أبو هُرَيرة" });
    await createNarratorViaApi(app, { name: "مالك بن أنس" });

    const duplicates = await request(app)
      .get("/api/narrators/duplicates")
      .expect(200);
    expect(duplicates.body.groups).toHaveLength(1);
    const ids = duplicates.body.groups[0].narrators.map(
      (narrator: { id: string }) => narrator.id,
    );
    expect(ids).toEqual(expect.arrayContaining([first.id, second.id]));
    expect(duplicates.body.groups[0].reasons.length).toBeGreaterThan(0);

    const list = await request(app).get("/api/narrators").expect(200);
    expect(list.body).toHaveLength(3);
  });
});

describe("Chapter API", () => {
  it("creates, updates, lists and deletes unused chapters", async () => {
    const { app } = await createTestContext();
    const created = await createChapterViaApi(app, 1, "باب ما جاء في خلق النبي");
    expect(created.id).toMatch(/^ch001$/);

    const updated = await request(app)
      .put(`/api/chapters/${created.id}`)
      .send({ name: "باب معدل", notes: "ملاحظة" })
      .expect(200);
    expect(updated.body.name).toBe("باب معدل");
    expect(updated.body.number).toBe(1);

    const list = await request(app).get("/api/chapters").expect(200);
    expect(list.body).toHaveLength(1);

    await request(app).delete(`/api/chapters/${created.id}`).expect(204);
    await request(app).get(`/api/chapters/${created.id}`).expect(404);
  });

  it("rejects duplicate chapter numbers on create and update", async () => {
    const { app } = await createTestContext();
    const first = await createChapterViaApi(app, 1);
    const second = await createChapterViaApi(app, 2);

    const duplicateCreate = await request(app)
      .post("/api/chapters")
      .send({ number: 1, name: "باب مكرر" })
      .expect(409);
    expect(duplicateCreate.body.error.code).toBe("DUPLICATE_CHAPTER_NUMBER");

    await request(app)
      .put(`/api/chapters/${second.id}`)
      .send({ number: 1 })
      .expect(409);

    await request(app)
      .put(`/api/chapters/${first.id}`)
      .send({ number: 1, name: "تحديث نفس الباب" })
      .expect(200);
  });

  it("validates chapter fields", async () => {
    const { app } = await createTestContext();
    await request(app)
      .post("/api/chapters")
      .send({ number: 0, name: "باب" })
      .expect(400);
    await request(app)
      .post("/api/chapters")
      .send({ number: 1, name: "" })
      .expect(400);
    await request(app)
      .post("/api/chapters")
      .send({ name: "باب" })
      .expect(400);
  });

  it("prevents deletion of a chapter referenced by a hadith", async () => {
    const { app } = await createTestContext();
    const chapter = await createChapterViaApi(app, 1);
    await createHadithViaApi(app, { number: 1, chapterId: chapter.id });

    const response = await request(app)
      .delete(`/api/chapters/${chapter.id}`)
      .expect(409);
    expect(response.body.error.code).toBe("CHAPTER_IN_USE");
  });

  it("protects referential integrity when deletion and creation race", async () => {
    const { app } = await createTestContext();
    const chapter = await createChapterViaApi(app, 1);

    const [createResponse, deleteResponse] = await Promise.all([
      request(app)
        .post("/api/hadiths")
        .send({ number: 1, chapterId: chapter.id }),
      request(app).delete(`/api/chapters/${chapter.id}`),
    ]);

    expect([201, 400, 409]).toContain(createResponse.status);
    expect([204, 409]).toContain(deleteResponse.status);

    const hadiths = await request(app).get("/api/hadiths").expect(200);
    const chapters = await request(app).get("/api/chapters").expect(200);
    if (hadiths.body.length > 0) {
      expect(
        chapters.body.some(
          (item: { id: string }) => item.id === hadiths.body[0].chapterId,
        ),
      ).toBe(true);
    }
  });
});
