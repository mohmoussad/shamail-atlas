import { describe, expect, it } from "vitest";
import {
  matchesArabicQuery,
  normalizeArabic,
  similarityScore,
  stripArabicMarks,
} from "@shamail/shared";

describe("Arabic search normalization", () => {
  it("normalizes alef variants, diacritics, tatweel, ta marbuta and alef maqsura", () => {
    expect(normalizeArabic("الأَعْرَج")).toBe("الاعرج");
    expect(normalizeArabic("أبو هُرَيْرَة")).toBe("ابو هريره");
    expect(normalizeArabic("إســـماعيل")).toBe("اسماعيل");
    expect(normalizeArabic("مُوسَى")).toBe("موسي");
    expect(normalizeArabic("فاطِمَة")).toBe("فاطمه");
    expect(normalizeArabic("آدم")).toBe("ادم");
  });

  it("does not mutate the stored source string", () => {
    const original = "أَبُو هُرَيْرَةَ";
    const normalized = normalizeArabic(original);
    expect(original).toBe("أَبُو هُرَيْرَةَ");
    expect(normalized).toBe("ابو هريره");
  });

  it("matches normalized queries against original Arabic text", () => {
    expect(matchesArabicQuery("أبو هُرَيْرَة", "ابو هريره")).toBe(true);
    expect(matchesArabicQuery("قُتَيْبَة بن سعيد", "قتيبه")).toBe(true);
    expect(matchesArabicQuery("مالك بن أنس", "مالك")).toBe(true);
    expect(matchesArabicQuery("مالك بن أنس", "أنس")).toBe(true);
    expect(matchesArabicQuery("مالك بن أنس", "ابن")).toBe(false);
    expect(matchesArabicQuery("مالك بن أنس", "أحمد")).toBe(false);
    expect(matchesArabicQuery("أي نص", "")).toBe(true);
  });

  it("removes only marks and tatweel when requested", () => {
    expect(stripArabicMarks("مُحَمَّدٌ")).toBe("محمد");
    expect(stripArabicMarks("محـــمد")).toBe("محمد");
    expect(stripArabicMarks("محمد")).toBe("محمد");
  });

  it("scores similar names for duplicate warnings", () => {
    expect(similarityScore("عبد الرحمن", "عبد الرحمن")).toBe(1);
    expect(similarityScore("عبد الرحمن", "عبدالرحمن")).toBeGreaterThan(0.85);
    expect(similarityScore("مالك بن أنس", "أحمد بن حنبل")).toBeLessThan(0.5);
  });
});
