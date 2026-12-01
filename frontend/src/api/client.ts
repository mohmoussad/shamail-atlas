import type {
  BackupInfo,
  Chapter,
  ChapterInput,
  Dataset,
  DuplicateReport,
  Hadith,
  HadithInput,
  HealthStatus,
  ImportResult,
  ImportValidationResult,
  Narrator,
  NarratorInput,
  NarratorStatistics,
  Statistics,
  ValidationIssue,
} from "@shamail/shared";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(
    message: string,
    status: number,
    code: string,
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  if (!response.ok) {
    let message = `فشل الطلب (${response.status})`;
    let code = "REQUEST_FAILED";
    let details: unknown;
    try {
      const body = (await response.json()) as {
        error?: { message?: string; code?: string; details?: unknown };
      };
      message = body.error?.message ?? message;
      code = body.error?.code ?? code;
      details = body.error?.details;
    } catch {
      // Keep the HTTP fallback message when the response is not JSON.
    }
    throw new ApiRequestError(message, response.status, code, details);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export { request as apiRequest };

const jsonBody = (value: unknown): RequestInit => ({
  body: JSON.stringify(value),
});

export const api = {
  listNarrators: () => request<Narrator[]>("/api/narrators"),
  getNarrator: (id: string) =>
    request<Narrator>(`/api/narrators/${encodeURIComponent(id)}`),
  getNarratorStatistics: (id: string) =>
    request<NarratorStatistics>(
      `/api/narrators/${encodeURIComponent(id)}/statistics`,
    ),
  getDuplicateNarrators: () =>
    request<DuplicateReport>("/api/narrators/duplicates"),
  createNarrator: (input: NarratorInput) =>
    request<Narrator>("/api/narrators", {
      method: "POST",
      ...jsonBody(input),
    }),
  updateNarrator: (id: string, input: Partial<NarratorInput>) =>
    request<Narrator>(`/api/narrators/${encodeURIComponent(id)}`, {
      method: "PUT",
      ...jsonBody(input),
    }),
  deleteNarrator: (id: string) =>
    request<void>(`/api/narrators/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listChapters: () => request<Chapter[]>("/api/chapters"),
  getChapter: (id: string) =>
    request<Chapter>(`/api/chapters/${encodeURIComponent(id)}`),
  createChapter: (input: ChapterInput) =>
    request<Chapter>("/api/chapters", { method: "POST", ...jsonBody(input) }),
  updateChapter: (id: string, input: Partial<ChapterInput>) =>
    request<Chapter>(`/api/chapters/${encodeURIComponent(id)}`, {
      method: "PUT",
      ...jsonBody(input),
    }),
  deleteChapter: (id: string) =>
    request<void>(`/api/chapters/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  listHadiths: () => request<Hadith[]>("/api/hadiths"),
  getHadith: (id: string) =>
    request<Hadith>(`/api/hadiths/${encodeURIComponent(id)}`),
  createHadith: (input: HadithInput) =>
    request<Hadith>("/api/hadiths", { method: "POST", ...jsonBody(input) }),
  updateHadith: (id: string, input: Partial<HadithInput>) =>
    request<Hadith>(`/api/hadiths/${encodeURIComponent(id)}`, {
      method: "PUT",
      ...jsonBody(input),
    }),
  deleteHadith: (id: string) =>
    request<void>(`/api/hadiths/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  getStatistics: () => request<Statistics>("/api/statistics"),
  getHealth: () => request<HealthStatus>("/api/health"),

  validateImport: (dataset: unknown) =>
    request<ImportValidationResult>("/api/import/validate", {
      method: "POST",
      ...jsonBody({ dataset }),
    }),
  importDataset: (dataset: Dataset) =>
    request<ImportResult>("/api/import", {
      method: "POST",
      ...jsonBody({ dataset, confirm: true }),
    }),
  createBackup: () =>
    request<{ file: string; createdAt: string }>("/api/backup", {
      method: "POST",
    }),
  listBackups: () => request<BackupInfo[]>("/api/backups"),
  restoreBackup: (file: string) =>
    request<ImportResult & { restoredFrom: string }>(
      `/api/backups/${encodeURIComponent(file)}/restore`,
      { method: "POST", ...jsonBody({ confirm: true }) },
    ),
};

export async function downloadExport(
  collection: "all" | "narrators" | "chapters" | "hadiths",
): Promise<string> {
  const response = await fetch(`/api/export?collection=${collection}`);
  if (!response.ok) {
    let message = "تعذر تصدير البيانات.";
    try {
      const body = (await response.json()) as { error?: { message?: string } };
      message = body.error?.message ?? message;
    } catch {
      // Ignore non-JSON error bodies.
    }
    throw new ApiRequestError(message, response.status, "EXPORT_FAILED");
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);
  const fileName = match?.[1] ?? `shamail-${collection}.json`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return fileName;
}

export function getErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof Error) return error.message;
  return String(error);
}

export function getErrorIssues(error: unknown): ValidationIssue[] {
  if (!(error instanceof ApiRequestError)) return [];
  if (!Array.isArray(error.details)) return [];
  return error.details.filter(
    (issue): issue is ValidationIssue =>
      typeof issue === "object" &&
      issue !== null &&
      "message" in issue &&
      typeof (issue as ValidationIssue).message === "string",
  );
}
