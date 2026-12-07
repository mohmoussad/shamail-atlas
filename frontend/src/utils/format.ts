import type { Narrator } from "@shamail/shared";

export function formatYear(year: number | null | undefined): string {
  if (year === null || year === undefined) return "—";
  return `${year} هـ`;
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("ar", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} بايت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

export function truncateText(text: string, limit = 100): string {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return "";
  return cleaned.length > limit ? `${cleaned.slice(0, limit)}…` : cleaned;
}

export function narratorMap(narrators: Narrator[]): Map<string, Narrator> {
  return new Map(narrators.map((narrator) => [narrator.id, narrator]));
}

export function chainLabel(
  ids: string[],
  narratorById: Map<string, Narrator>,
): string {
  if (ids.length === 0) return "إسناد فارغ";
  return ids
    .map((id) => narratorById.get(id)?.name ?? `غير معروف (${id})`)
    .join(" ← ");
}
