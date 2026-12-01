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

describe("Hadith API and Isnad order", () => {
  it("stores multiple ordered Isnad paths with stable generated IDs", async () => {
    const { app } = await createTestContext();
    const names = [
      "الترمذي",
      "قتيبة بن سعيد",
      "مالك بن أنس",
      "أبو الزناد",
      "الأعرج",
      "أبو هريرة",
    ];
    const narrators = [];
    for (const name of names) {
      narrators.push(await createNarratorViaApi(app, { name }));
    }
    const [tirmidhi, qutaybah, malik, abuZinad, araj, abuHurayrah] = narrators;
    const chapter = await createChapterViaApi(app, 1);

    const pathOne = [
      tirmidhi.id,
      qutaybah.id,
      malik.id,
      abuZinad.id,
      araj.id,
      abuHurayrah.id,
    ];
    const pathTwo = [
      tirmidhi.id,
      qutaybah.id,
      abuZinad.id,
      araj.id,
      abuHurayrah.id,
    ];

    const created = await createHadithViaApi(app, {
      number: 81,
      chapterId: chapter.id,
      text: "كان النبي ﷺ…",
      originalIsnadText: "حدثنا قتيبة عن مالك…",
      isnads: [
        { narrators: pathOne, notes: "الطريق الأول", termination: "companion" },
        { narrators: pathTwo, notes: "الطريق الثاني", termination: "companion" },
      ],
      status: "reviewed",
      source: { edition: "طبعة تجريبية", page: 12 },
    });

    expect(created.id).toBe("h001");
    expect(created.isnads).toHaveLength(2);
    expect(created.isnads[0].id).toBe("h001-i01");
    expect(created.isnads[1].id).toBe("h001-i02");
    expect(created.isnads[0].narrators).toEqual(pathOne);
    expect(created.isnads[1].narrators).toEqual(pathTwo);
    expect(created.isnads[0].termination).toBe("companion");
    expect(created.source).toEqual({ edition: "طبعة تجريبية", page: 12 });

    const fetched = await request(app).get(`/api/hadiths/${created.id}`).expect(200);
    expect(fetched.body.isnads[0].narrators).toEqual(pathOne);
    expect(fetched.body.isnads[1].narrators).toEqual(pathTwo);
  });

  it("preserves order while editing and keeps Isnad IDs stable", async () => {
    const { app } = await createTestContext();
    const first = await createNarratorViaApi(app, { name: "الأول" });
    const second = await createNarratorViaApi(app, { name: "الثاني" });
    const third = await createNarratorViaApi(app, { name: "الثالث" });
    const chapter = await createChapterViaApi(app, 1);
    const created = await createHadithViaApi(app, {
      number: 1,
      chapterId: chapter.id,
      text: "نص أصلي",
      isnads: [{ narrators: [first.id, second.id, third.id], notes: "قبل" }],
    });
    const originalIsnadId = created.isnads[0].id;

    const updated = await request(app)
      .put(`/api/hadiths/${created.id}`)
      .send({
        text: "نص معدل",
        status: "reviewed",
        isnads: [
          {
            id: originalIsnadId,
            narrators: [third.id, first.id, second.id],
            notes: "بعد",
          },
          { narrators: [first.id, third.id] },
        ],
      })
      .expect(200);

    expect(updated.body.text).toBe("نص معدل");
    expect(updated.body.status).toBe("reviewed");
    expect(updated.body.isnads).toHaveLength(2);
    expect(updated.body.isnads[0].id).toBe(originalIsnadId);
    expect(updated.body.isnads[0].narrators).toEqual([
      third.id,
      first.id,
      second.id,
    ]);
    expect(updated.body.isnads[0].notes).toBe("بعد");
    expect(updated.body.isnads[1].id).toBe("h001-i02");
  });

  it("does not wipe fields when performing a partial update", async () => {
    const { app } = await createTestContext();
    const narrator = await createNarratorViaApi(app, { name: "راوٍ" });
    const chapter = await createChapterViaApi(app, 1);
    const created = await createHadithViaApi(app, {
      number: 1,
      chapterId: chapter.id,
      text: "نص محفوظ",
      originalIsnadText: "إسناد محفوظ",
      notes: "ملاحظة محفوظة",
      source: { edition: "الطبعة", page: 7 },
      isnads: [{ narrators: [narrator.id] }],
    });

    const updated = await request(app)
      .put(`/api/hadiths/${created.id}`)
      .send({ status: "reviewed" })
      .expect(200);

    expect(updated.body.text).toBe("نص محفوظ");
    expect(updated.body.originalIsnadText).toBe("إسناد محفوظ");
    expect(updated.body.notes).toBe("ملاحظة محفوظة");
    expect(updated.body.source).toEqual({ edition: "الطبعة", page: 7 });
    expect(updated.body.isnads).toHaveLength(1);
  });

  it("requires at least one non-empty Isnad before verification", async () => {
    const { app } = await createTestContext();
    const chapter = await createChapterViaApi(app, 1);

    await request(app)
      .post("/api/hadiths")
      .send({ number: 1, chapterId: chapter.id, status: "verified" })
      .expect(400);

    await request(app)
      .post("/api/hadiths")
      .send({
        number: 1,
        chapterId: chapter.id,
        status: "verified",
        isnads: [{ narrators: [] }],
      })
      .expect(400);

    const draft = await createHadithViaApi(app, {
      number: 1,
      chapterId: chapter.id,
      status: "draft",
    });
    expect(draft.status).toBe("draft");

    await request(app)
      .put(`/api/hadiths/${draft.id}`)
      .send({ status: "verified" })
      .expect(400);

    const narrator = await createNarratorViaApi(app, { name: "راوٍ" });
    const verified = await request(app)
      .put(`/api/hadiths/${draft.id}`)
      .send({
        status: "verified",
        isnads: [{ narrators: [narrator.id] }],
      })
      .expect(200);
    expect(verified.body.status).toBe("verified");
  });

  it("rejects missing chapter and narrator references", async () => {
    const { app } = await createTestContext();
    const chapter = await createChapterViaApi(app, 1);
    const narrator = await createNarratorViaApi(app, { name: "راوٍ" });

    await request(app)
      .post("/api/hadiths")
      .send({ number: 1, chapterId: "ch999" })
      .expect(400);

    const invalidNarrator = await request(app)
      .post("/api/hadiths")
      .send({
        number: 1,
        chapterId: chapter.id,
        isnads: [{ narrators: [narrator.id, "n999"] }],
      })
      .expect(400);
    expect(invalidNarrator.body.error.details.missingNarratorIds).toEqual(["n999"]);

    const list = await request(app).get("/api/hadiths").expect(200);
    expect(list.body).toHaveLength(0);
  });

  it("enforces unique hadith numbers and globally unique Isnad IDs", async () => {
    const { app } = await createTestContext();
    const chapter = await createChapterViaApi(app, 1);

    const first = await createHadithViaApi(app, {
      number: 1,
      chapterId: chapter.id,
      isnads: [{ id: "shared-isnad", narrators: [] }],
    });
    expect(first.isnads[0].id).toBe("shared-isnad");

    const duplicateNumber = await request(app)
      .post("/api/hadiths")
      .send({ number: 1, chapterId: chapter.id })
      .expect(409);
    expect(duplicateNumber.body.error.code).toBe("DUPLICATE_HADITH_NUMBER");

    const duplicateIsnad = await request(app)
      .post("/api/hadiths")
      .send({
        number: 2,
        chapterId: chapter.id,
        isnads: [{ id: "shared-isnad", narrators: [] }],
      })
      .expect(409);
    expect(duplicateIsnad.body.error.code).toBe("DUPLICATE_ISNAD_ID");

    const duplicateWithin = await request(app)
      .post("/api/hadiths")
      .send({
        number: 3,
        chapterId: chapter.id,
        isnads: [
          { id: "within", narrators: [] },
          { id: "within", narrators: [] },
        ],
      })
      .expect(409);
    expect(duplicateWithin.body.error.code).toBe("DUPLICATE_ISNAD_ID");

    const second = await createHadithViaApi(app, { number: 2, chapterId: chapter.id });
    await request(app)
      .put(`/api/hadiths/${second.id}`)
      .send({ isnads: [{ id: "shared-isnad", narrators: [] }] })
      .expect(409);
  });

  it("validates statuses, terminations and payload types", async () => {
    const { app } = await createTestContext();
    const chapter = await createChapterViaApi(app, 1);

    await request(app)
      .post("/api/hadiths")
      .send({ number: 1, chapterId: chapter.id, status: "approved" })
      .expect(400);

    await request(app)
      .post("/api/hadiths")
      .send({
        number: 1,
        chapterId: chapter.id,
        isnads: [{ narrators: [], termination: "sahabi" }],
      })
      .expect(400);

    const valid = await createHadithViaApi(app, {
      number: 1,
      chapterId: chapter.id,
      isnads: [{ narrators: [], termination: "prophet" }],
    });
    expect(valid.isnads[0].termination).toBe("prophet");
  });

  it("updates, deletes and returns 404 for missing hadiths", async () => {
    const { app } = await createTestContext();
    const chapter = await createChapterViaApi(app, 1);
    const created = await createHadithViaApi(app, { number: 1, chapterId: chapter.id });
    const secondChapter = await createChapterViaApi(app, 2);

    const updated = await request(app)
      .put(`/api/hadiths/${created.id}`)
      .send({ chapterId: secondChapter.id, notes: "منقول" })
      .expect(200);
    expect(updated.body.chapterId).toBe(secondChapter.id);

    await request(app)
      .put("/api/hadiths/h999")
      .send({ notes: "غير موجود" })
      .expect(404);
    await request(app).get("/api/hadiths/h999").expect(404);

    await request(app).delete(`/api/hadiths/${created.id}`).expect(204);
    await request(app).get(`/api/hadiths/${created.id}`).expect(404);
    await request(app).delete(`/api/hadiths/${created.id}`).expect(404);
  });

  it("filters hadiths by normalized text, chapter, status and narrator", async () => {
    const { app } = await createTestContext();
    const narrator = await createNarratorViaApi(app, { name: "أبو هريرة" });
    const otherNarrator = await createNarratorViaApi(app, { name: "مالك" });
    const firstChapter = await createChapterViaApi(app, 1);
    const secondChapter = await createChapterViaApi(app, 2);

    const first = await createHadithViaApi(app, {
      number: 5,
      chapterId: firstChapter.id,
      text: "عن أبي هريرة قال…",
      status: "reviewed",
      isnads: [{ narrators: [narrator.id] }],
    });
    await createHadithViaApi(app, {
      number: 2,
      chapterId: secondChapter.id,
      text: "نص آخر",
      status: "draft",
      isnads: [{ narrators: [otherNarrator.id] }],
    });

    const normalizedSearch = await request(app)
      .get("/api/hadiths?q=ابي هريره")
      .expect(200);
    expect(normalizedSearch.body).toHaveLength(1);
    expect(normalizedSearch.body[0].id).toBe(first.id);

    const numberSearch = await request(app).get("/api/hadiths?q=5").expect(200);
    expect(numberSearch.body).toHaveLength(1);

    const byChapter = await request(app)
      .get(`/api/hadiths?chapterId=${secondChapter.id}`)
      .expect(200);
    expect(byChapter.body).toHaveLength(1);
    expect(byChapter.body[0].chapterId).toBe(secondChapter.id);

    const byStatus = await request(app)
      .get("/api/hadiths?status=reviewed")
      .expect(200);
    expect(byStatus.body).toHaveLength(1);

    const byNarrator = await request(app)
      .get(`/api/hadiths?narratorId=${narrator.id}`)
      .expect(200);
    expect(byNarrator.body).toHaveLength(1);

    const all = await request(app).get("/api/hadiths").expect(200);
    expect(all.body.map((hadith: { number: number }) => hadith.number)).toEqual([2, 5]);
    expect(all.body[1].text).toBe("عن أبي هريرة قال…");
  });
});
