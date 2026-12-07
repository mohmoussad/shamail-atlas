import type { Hadith, HadithStatus, IsnadTermination } from "@shamail/shared";

export interface DraftIsnad {
  key: string;
  id?: string;
  narrators: string[];
  notes: string;
  termination: IsnadTermination;
}

export interface HadithDraft {
  number: string;
  chapterId: string;
  text: string;
  originalIsnadText: string;
  propheticRelation: Hadith["propheticRelation"];
  sourceEdition: string;
  sourcePage: string;
  status: HadithStatus;
  notes: string;
  isnads: DraftIsnad[];
}

export function newKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }
  return `key-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createEmptyIsnad(): DraftIsnad {
  return {
    key: newKey(),
    narrators: [],
    notes: "",
    termination: "unknown",
  };
}

export function createEmptyDraft(number: number, chapterId = ""): HadithDraft {
  return {
    number: String(number),
    chapterId,
    text: "",
    originalIsnadText: "",
    propheticRelation: "unknown",
    sourceEdition: "",
    sourcePage: "",
    status: "draft",
    notes: "",
    isnads: [createEmptyIsnad()],
  };
}

export function draftFromHadith(hadith: Hadith): HadithDraft {
  return {
    number: String(hadith.number),
    chapterId: hadith.chapterId,
    text: hadith.text,
    originalIsnadText: hadith.originalIsnadText,
    propheticRelation: hadith.propheticRelation,
    sourceEdition: hadith.source.edition,
    sourcePage: hadith.source.page?.toString() ?? "",
    status: hadith.status,
    notes: hadith.notes,
    isnads: hadith.isnads.map((isnad) => ({
      key: newKey(),
      id: isnad.id,
      narrators: [...isnad.narrators],
      notes: isnad.notes,
      termination: isnad.termination,
    })),
  };
}
