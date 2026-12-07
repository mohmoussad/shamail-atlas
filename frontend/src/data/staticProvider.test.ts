import { afterEach, describe, expect, it, vi } from "vitest";
import {
  calculateNarratorStatistics,
  calculateStatistics,
  type Chapter,
  type Dataset,
  type Hadith,
  type Narrator,
} from "@shamail/shared";
import { StaticDataProvider } from "./staticProvider";
import type { DataProvider } from "./types";
import { DataRequestError } from "./errors";

const narrator: Narrator = {
  id: "n001",
  name: "أبو هريرة",
  fullName: "عبد الرحمن بن صخر الدوسي",
  aliases: ["أبو زرعة"],
  generation: "companion",
  tabaqa: 1,
  birthYear: null,
  deathYear: 57,
  birthPlace: null,
  residence: ["المدينة"],
  biography: "",
  references: [],
  notes: "",
};

const chapter: Chapter = {
  id: "ch001",
  number: 1,
  name: "باب ما جاء في خُلُقه",
  notes: "",
};

const hadith: Hadith = {
  id: "h001",
  number: 1,
  chapterId: "ch001",
  text: "كان رسول الله ﷺ أحسن الناس خلقًا.",
  originalIsnadText: "حدثنا مالك عن أبي الزناد عن الأعرج عن أبي هريرة",
  propheticRelation: "unknown",
  isnads: [
    {
      id: "h001-i01",
      narrators: ["n001"],
      notes: "",
      termination: "unknown",
    },
  ],
  source: { edition: "نسخة تجريبية", page: 1 },
  status: "reviewed",
  notes: "",
};

const dataset: Dataset = {
  narrators: [narrator],
  chapters: [chapter],
  hadiths: [hadith],
};

function jsonResponse(value: unknown): Response {
  return new Response(JSON.stringify(value), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

function createFetch() {
  const files: Record<string, unknown> = {
    "narrators.json": dataset.narrators,
    "chapters.json": dataset.chapters,
    "hadiths.json": dataset.hadiths,
    "statistics.json": calculateStatistics(dataset),
  };
  const calls: string[] = [];
  const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    calls.push(url);
    const name = url.split("/").pop() ?? "";
    if (!(name in files)) return new Response("missing", { status: 404 });
    return jsonResponse(files[name]);
  });
  return { fetchImpl, calls };
}

afterEach(() => vi.unstubAllGlobals());

describe("StaticDataProvider", () => {
  it("uses the browser fetch with its global receiver", async () => {
    const { fetchImpl, calls } = createFetch();
    vi.stubGlobal("fetch", function (this: unknown, input: RequestInfo | URL) {
      if (this !== globalThis) throw new TypeError("Illegal invocation");
      return fetchImpl(input);
    });
    const provider = new StaticDataProvider({ baseUrl: "/shamail-atlas/" });
    await expect(provider.reads.getStatistics()).resolves.toEqual(
      calculateStatistics(dataset),
    );
    expect(calls).toEqual(["/shamail-atlas/data/statistics.json"]);
  });
  it("is read-only and never exposes write capabilities", () => {
    const provider: DataProvider = new StaticDataProvider({
      baseUrl: "/shamail-atlas/",
      fetchImpl: createFetch().fetchImpl,
    });
    expect(provider.mode).toBe("public");
    expect(provider.writes).toBeUndefined();
  });

  it("loads and validates committed JSON under the configured base path", async () => {
    const { fetchImpl, calls } = createFetch();
    const provider = new StaticDataProvider({
      baseUrl: "/shamail-atlas/",
      fetchImpl,
    });

    await expect(provider.reads.listNarrators()).resolves.toEqual([narrator]);
    await expect(provider.reads.getHadith("h001")).resolves.toEqual(hadith);
    await expect(provider.reads.getStatistics()).resolves.toEqual(
      calculateStatistics(dataset),
    );

    expect(calls.length).toBeGreaterThan(0);
    for (const url of calls) {
      expect(url.startsWith("/shamail-atlas/data/")).toBe(true);
    }
  });

  it("reuses cached collection files for repeated reads", async () => {
    const { fetchImpl, calls } = createFetch();
    const provider = new StaticDataProvider({ baseUrl: "/", fetchImpl });

    await provider.reads.listNarrators();
    await provider.reads.listChapters();
    await provider.reads.listHadiths();

    const datasetCalls = calls.filter((url) => url.includes("/data/"));
    expect(datasetCalls).toHaveLength(3);
  });

  it("throws a typed request error for records missing from the published data", async () => {
    const provider = new StaticDataProvider({
      baseUrl: "/",
      fetchImpl: createFetch().fetchImpl,
    });

    await expect(provider.reads.getHadith("h999")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("rejects malformed dataset files", async () => {
    const fetchImpl = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("statistics.json")) return jsonResponse({});
      return jsonResponse([{ id: 1 }]);
    });
    const provider = new StaticDataProvider({ baseUrl: "/", fetchImpl });

    await expect(provider.reads.listNarrators()).rejects.toBeInstanceOf(
      DataRequestError,
    );
  });

  it("computes narrator statistics locally from the published dataset", async () => {
    const provider = new StaticDataProvider({
      baseUrl: "/",
      fetchImpl: createFetch().fetchImpl,
    });
    await expect(provider.reads.getNarratorStatistics("n001")).resolves.toEqual(
      calculateNarratorStatistics(dataset, "n001"),
    );
  });
});
