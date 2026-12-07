import {
  calculateNarratorStatistics,
  datasetSchema,
  duplicateReport,
  statisticsSchema,
  type Chapter,
  type Dataset,
  type DuplicateReport,
  type Hadith,
  type Narrator,
  type NarratorStatistics,
  type Statistics,
} from "@shamail/shared";
import type { DataProvider, ReadProvider } from "./types";
import { DataRequestError } from "./errors";

export interface StaticDataProviderOptions {
  /** Base path of the deployed site, always ending in "/". */
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

function normalizeBase(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
}

function issuesOf(error: {
  issues: Array<{
    code: string;
    message: string;
    path: Array<string | number>;
  }>;
}) {
  return error.issues.map((issue) => ({
    code: issue.code,
    message: issue.message,
    path: issue.path.join("."),
  }));
}

/**
 * Read-only provider for the GitHub Pages build. It fetches only the JSON files
 * shipped under `<base>/data/`, validates them with the shared schemas, and
 * caches them in memory. There are no external requests and no writes.
 */
export class StaticDataProvider implements DataProvider {
  readonly mode = "public" as const;
  readonly reads: ReadProvider;

  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly cache = new Map<string, Promise<unknown>>();

  constructor(options: StaticDataProviderOptions = {}) {
    this.baseUrl = normalizeBase(
      options.baseUrl ??
        (typeof import.meta.env.BASE_URL === "string"
          ? import.meta.env.BASE_URL
          : "/"),
    );
    // Browser fetch requires its Window receiver; calling an unbound function
    // through this.fetchImpl would throw before issuing any network request.
    this.fetchImpl = options.fetchImpl ?? fetch.bind(globalThis);

    this.reads = {
      listNarrators: async () => (await this.loadDataset()).narrators,
      getNarrator: async (id) => {
        const narrator = (await this.loadDataset()).narrators.find(
          (item) => item.id === id,
        );
        if (!narrator) throw notFound("الراوي غير موجود في البيانات المنشورة.");
        return narrator;
      },
      listChapters: async () => (await this.loadDataset()).chapters,
      getChapter: async (id) => {
        const chapter = (await this.loadDataset()).chapters.find(
          (item) => item.id === id,
        );
        if (!chapter) throw notFound("الباب غير موجود في البيانات المنشورة.");
        return chapter;
      },
      listHadiths: async () => (await this.loadDataset()).hadiths,
      getHadith: async (id) => {
        const hadith = (await this.loadDataset()).hadiths.find(
          (item) => item.id === id,
        );
        if (!hadith) throw notFound("الحديث غير موجود في البيانات المنشورة.");
        return hadith;
      },
      getStatistics: () => this.loadStatistics(),
      getNarratorStatistics: async (id) => {
        const statistics = calculateNarratorStatistics(
          await this.loadDataset(),
          id,
        );
        if (!statistics) {
          throw notFound("الراوي غير موجود في البيانات المنشورة.");
        }
        return statistics;
      },
      getDuplicateNarrators: async () =>
        duplicateReport((await this.loadDataset()).narrators),
    };
  }

  private dataUrl(fileName: string): string {
    return `${this.baseUrl}data/${fileName}`;
  }

  private async fetchJson(fileName: string): Promise<unknown> {
    const url = this.dataUrl(fileName);
    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        headers: { Accept: "application/json" },
      });
    } catch (error) {
      throw new DataRequestError(
        `تعذر تحميل ملف البيانات المنشور: ${fileName}`,
        0,
        "STATIC_DATA_UNAVAILABLE",
        error instanceof Error ? error.message : String(error),
      );
    }

    if (!response.ok) {
      throw new DataRequestError(
        `لم يُعثر على ملف البيانات المنشور: ${fileName} (${response.status})`,
        response.status,
        "STATIC_DATA_UNAVAILABLE",
      );
    }

    try {
      return await response.json();
    } catch (error) {
      throw new DataRequestError(
        `ملف البيانات المنشور ليس JSON صالحًا: ${fileName}`,
        response.status,
        "STATIC_DATA_INVALID",
        error instanceof Error ? error.message : String(error),
      );
    }
  }

  private cached<T>(key: string, load: () => Promise<T>): Promise<T> {
    const existing = this.cache.get(key) as Promise<T> | undefined;
    if (existing) return existing;

    const pending = load().catch((error: unknown) => {
      // Allow a later retry instead of pinning a rejected promise forever.
      this.cache.delete(key);
      throw error;
    });
    this.cache.set(key, pending);
    return pending;
  }

  private loadDataset(): Promise<Dataset> {
    return this.cached("dataset", async () => {
      const [narrators, chapters, hadiths] = await Promise.all([
        this.fetchJson("narrators.json"),
        this.fetchJson("chapters.json"),
        this.fetchJson("hadiths.json"),
      ]);

      const parsed = datasetSchema.safeParse({ narrators, chapters, hadiths });
      if (!parsed.success) {
        throw new DataRequestError(
          "البيانات المنشورة لا تطابق المخطط المعروف.",
          200,
          "STATIC_DATA_INVALID",
          issuesOf(parsed.error),
        );
      }
      return parsed.data;
    });
  }

  private loadStatistics(): Promise<Statistics> {
    return this.cached("statistics", async () => {
      const value = await this.fetchJson("statistics.json");
      const parsed = statisticsSchema.safeParse(value);
      if (!parsed.success) {
        throw new DataRequestError(
          "ملف الإحصاءات المنشور لا يطابق المخطط المعروف.",
          200,
          "STATIC_DATA_INVALID",
          issuesOf(parsed.error),
        );
      }
      return parsed.data;
    });
  }
}

function notFound(message: string): DataRequestError {
  return new DataRequestError(message, 404, "NOT_FOUND");
}

export type {
  Chapter,
  Hadith,
  Narrator,
  NarratorStatistics,
  Statistics,
  DuplicateReport,
};
