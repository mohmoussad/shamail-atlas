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

describe("Statistics", () => {
  it("returns zeroed statistics for an empty dataset", async () => {
    const { app } = await createTestContext();
    const response = await request(app).get("/api/statistics").expect(200);

    expect(response.body.totals).toEqual({
      hadiths: 0,
      narrators: 0,
      chapters: 0,
      isnads: 0,
    });
    expect(response.body.statusCounts).toEqual({
      draft: 0,
      reviewed: 0,
      verified: 0,
    });
    expect(response.body.recentHadiths).toEqual([]);
    expect(response.body.recentNarrators).toEqual([]);
    expect(response.body.integrity.ok).toBe(true);
  });

  it("computes totals, status counts and recent entities dynamically", async () => {
    const { app } = await createTestContext();
    const early = await createNarratorViaApi(app, { name: "الأعرج" });
    const middle = await createNarratorViaApi(app, { name: "أبو الزناد" });
    const late = await createNarratorViaApi(app, { name: "مالك" });
    const chapterOne = await createChapterViaApi(app, 1, "الباب الأول");
    const chapterTwo = await createChapterViaApi(app, 2, "الباب الثاني");

    const first = await createHadithViaApi(app, {
      number: 1,
      chapterId: chapterOne.id,
      text: "الحديث الأول",
      status: "reviewed",
      isnads: [
        { narrators: [late.id, middle.id, early.id] },
        { narrators: [late.id, early.id] },
      ],
    });
    const second = await createHadithViaApi(app, {
      number: 2,
      chapterId: chapterTwo.id,
      text: "الحديث الثاني",
      status: "verified",
      isnads: [{ narrators: [late.id, middle.id, early.id] }],
    });

    const response = await request(app).get("/api/statistics").expect(200);
    expect(response.body.totals).toEqual({
      hadiths: 2,
      narrators: 3,
      chapters: 2,
      isnads: 3,
    });
    expect(response.body.statusCounts).toEqual({
      draft: 0,
      reviewed: 1,
      verified: 1,
    });
    expect(
      response.body.recentHadiths.map((hadith: { id: string }) => hadith.id),
    ).toEqual([second.id, first.id]);
    expect(response.body.recentHadiths[0].chapterName).toBe("الباب الثاني");
    expect(response.body.recentHadiths[1].isnadCount).toBe(2);
    expect(
      response.body.recentNarrators.map((narrator: { id: string }) => narrator.id),
    ).toEqual([late.id, middle.id, early.id]);
    expect(response.body.integrity.ok).toBe(true);
  });

  it("distinguishes distinct hadiths, Isnad paths and occurrences per narrator", async () => {
    const { app } = await createTestContext();
    const earliest = await createNarratorViaApi(app, { name: "الأعرج" });
    const teacher = await createNarratorViaApi(app, { name: "أبو الزناد" });
    const student = await createNarratorViaApi(app, { name: "مالك" });
    const firstChapter = await createChapterViaApi(app, 1, "الأول");
    const secondChapter = await createChapterViaApi(app, 2, "الثاني");

    await createHadithViaApi(app, {
      number: 1,
      chapterId: firstChapter.id,
      isnads: [
        { narrators: [student.id, teacher.id, earliest.id] },
        { narrators: [student.id, earliest.id] },
      ],
    });
    await createHadithViaApi(app, {
      number: 2,
      chapterId: secondChapter.id,
      isnads: [{ narrators: [student.id, teacher.id, earliest.id] }],
    });

    const earliestStats = await request(app)
      .get(`/api/narrators/${earliest.id}/statistics`)
      .expect(200);
    expect(earliestStats.body.narratorId).toBe(earliest.id);
    expect(earliestStats.body.distinctHadiths).toBe(2);
    expect(earliestStats.body.isnadPaths).toBe(3);
    expect(earliestStats.body.occurrences).toBe(3);
    expect(earliestStats.body.teachers).toEqual([]);
    expect(earliestStats.body.students).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ narratorId: teacher.id, count: 2 }),
        expect.objectContaining({ narratorId: student.id, count: 1 }),
      ]),
    );
    expect(earliestStats.body.chapters).toHaveLength(2);
    expect(earliestStats.body.hadiths).toHaveLength(2);
    expect(
      earliestStats.body.hadiths.map((hadith: { number: number }) => hadith.number),
    ).toEqual([1, 2]);

    const teacherStats = await request(app)
      .get(`/api/narrators/${teacher.id}/statistics`)
      .expect(200);
    expect(teacherStats.body.distinctHadiths).toBe(2);
    expect(teacherStats.body.isnadPaths).toBe(2);
    expect(teacherStats.body.occurrences).toBe(2);
    expect(teacherStats.body.teachers).toEqual([
      expect.objectContaining({ narratorId: earliest.id, count: 2 }),
    ]);
    expect(teacherStats.body.students).toEqual([
      expect.objectContaining({ narratorId: student.id, count: 2 }),
    ]);

    const studentStats = await request(app)
      .get(`/api/narrators/${student.id}/statistics`)
      .expect(200);
    expect(studentStats.body.distinctHadiths).toBe(2);
    expect(studentStats.body.isnadPaths).toBe(3);
    expect(studentStats.body.occurrences).toBe(3);
    expect(studentStats.body.teachers).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ narratorId: teacher.id, count: 2 }),
        expect.objectContaining({ narratorId: earliest.id, count: 1 }),
      ]),
    );
    expect(studentStats.body.students).toEqual([]);
    expect(
      studentStats.body.hadiths.find(
        (hadith: { number: number }) => hadith.number === 1,
      ).isnadCount,
    ).toBe(2);
  });

  it("returns 404 for statistics of a missing narrator", async () => {
    const { app } = await createTestContext();
    await request(app).get("/api/narrators/n999/statistics").expect(404);
  });
});
