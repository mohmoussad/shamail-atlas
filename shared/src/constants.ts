export const GENERATIONS = [
  "companion",
  "tabii",
  "tabi_al_tabii",
  "later",
  "unknown",
] as const;

export type Generation = (typeof GENERATIONS)[number];

export const HADITH_STATUSES = ["draft", "reviewed", "verified"] as const;

export type HadithStatus = (typeof HADITH_STATUSES)[number];

export const ISNAD_TERMINATIONS = [
  "prophet",
  "companion",
  "successor",
  "other",
  "unknown",
] as const;

export type IsnadTermination = (typeof ISNAD_TERMINATIONS)[number];

export const GENERATION_LABELS: Record<Generation, string> = {
  companion: "صحابي",
  tabii: "تابعي",
  tabi_al_tabii: "تبع التابعين",
  later: "متأخر",
  unknown: "غير محدد",
};

export const HADITH_STATUS_LABELS: Record<HadithStatus, string> = {
  draft: "مسودة",
  reviewed: "قيد المراجعة",
  verified: "تم التحقق",
};

export const ISNAD_TERMINATION_LABELS: Record<IsnadTermination, string> = {
  prophet: "ينتهي إلى النبي ﷺ",
  companion: "ينتهي إلى صحابي",
  successor: "ينتهي إلى تابعي",
  other: "ينتهي إلى راوٍ آخر",
  unknown: "غير محدد",
};

export const COLLECTION_NAMES = ["narrators", "chapters", "hadiths"] as const;

export type CollectionName = (typeof COLLECTION_NAMES)[number];

export const DATASET_FORMAT = "shamail-atlas-dataset";
export const DATASET_VERSION = 1;
