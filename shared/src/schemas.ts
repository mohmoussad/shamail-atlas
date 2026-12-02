import { z } from "zod";
import {
  DATASET_FORMAT,
  GENERATIONS,
  HADITH_STATUSES,
  ISNAD_TERMINATIONS,
} from "./constants.js";

export const idSchema = z
  .string()
  .trim()
  .min(1, "المعرّف مطلوب")
  .max(100, "المعرّف طويل جدًا")
  .regex(
    /^[A-Za-z0-9._-]+$/,
    "المعرّف يجب أن يحتوي على أحرف إنجليزية وأرقام فقط",
  );

export const generationSchema = z.enum(GENERATIONS);
export const hadithStatusSchema = z.enum(HADITH_STATUSES);
export const isnadTerminationSchema = z.enum(ISNAD_TERMINATIONS);

const nonEmptyName = z
  .string()
  .trim()
  .min(1, "الاسم مطلوب")
  .max(300, "الاسم طويل جدًا");

const optionalText = z.string().max(5000);
const hijriYear = z
  .number()
  .int("السنة يجب أن تكون عددًا صحيحًا")
  .min(-100, "السنة خارج النطاق المعقول")
  .max(1600, "السنة خارج النطاق المعقول")
  .nullable();

/* -------------------------------------------------------------------------- */
/* Narrators                                                                   */
/* -------------------------------------------------------------------------- */

const narratorShape = {
  name: nonEmptyName,
  fullName: z.string().trim().max(500, "الاسم الكامل طويل جدًا").default(""),
  aliases: z
    .array(z.string().trim().min(1).max(300))
    .max(50, "عدد الأسماء البديلة كبير جدًا")
    .default([]),
  generation: generationSchema.default("unknown"),
  tabaqa: z.number().int().min(1).max(20).nullable().default(null),
  birthYear: hijriYear.default(null),
  deathYear: hijriYear.default(null),
  birthPlace: z.string().trim().max(300).nullable().default(null),
  residence: z
    .array(z.string().trim().min(1).max(300))
    .max(50)
    .default([]),
  biography: optionalText.default(""),
  references: z.array(z.string().trim().min(1).max(1000)).default([]),
  notes: optionalText.default(""),
} as const;

const narratorUpdateShape = {
  name: nonEmptyName.optional(),
  fullName: z.string().trim().max(500).optional(),
  aliases: z.array(z.string().trim().min(1).max(300)).max(50).optional(),
  generation: generationSchema.optional(),
  tabaqa: z.number().int().min(1).max(20).nullable().optional(),
  birthYear: hijriYear.optional(),
  deathYear: hijriYear.optional(),
  birthPlace: z.string().trim().max(300).nullable().optional(),
  residence: z.array(z.string().trim().min(1).max(300)).max(50).optional(),
  biography: optionalText.optional(),
  references: z.array(z.string().trim().min(1).max(1000)).optional(),
  notes: optionalText.optional(),
} as const;

export const narratorSchema = z
  .object({ id: idSchema, ...narratorShape })
  .strict();

export const narratorCreateSchema = z.object(narratorShape).strict();
export const narratorUpdateSchema = z.object(narratorUpdateShape).strict();

/* -------------------------------------------------------------------------- */
/* Chapters                                                                    */
/* -------------------------------------------------------------------------- */

const chapterNumber = z
  .number()
  .int("رقم الباب يجب أن يكون عددًا صحيحًا")
  .positive("رقم الباب يجب أن يكون أكبر من صفر")
  .max(10000, "رقم الباب كبير جدًا");

export const chapterSchema = z
  .object({
    id: idSchema,
    number: chapterNumber,
    name: nonEmptyName,
    notes: optionalText.default(""),
  })
  .strict();

export const chapterCreateSchema = z
  .object({
    number: chapterNumber,
    name: nonEmptyName,
    notes: optionalText.default(""),
  })
  .strict();

export const chapterUpdateSchema = z
  .object({
    number: chapterNumber.optional(),
    name: nonEmptyName.optional(),
    notes: optionalText.optional(),
  })
  .strict();

/* -------------------------------------------------------------------------- */
/* Hadiths and Isnads                                                          */
/* -------------------------------------------------------------------------- */

export const isnadSchema = z
  .object({
    id: idSchema,
    narrators: z.array(idSchema).default([]),
    notes: optionalText.default(""),
    termination: isnadTerminationSchema.default("unknown"),
  })
  .strict();

export const isnadInputSchema = z
  .object({
    id: idSchema.optional(),
    narrators: z.array(idSchema).default([]),
    notes: optionalText.default(""),
    termination: isnadTerminationSchema.default("unknown"),
  })
  .strict();

export const hadithSourceSchema = z
  .object({
    edition: z.string().trim().max(300).default(""),
    page: z
      .number()
      .int()
      .positive("رقم الصفحة يجب أن يكون أكبر من صفر")
      .nullable()
      .default(null),
  })
  .strict();

const hadithNumber = z
  .number()
  .int("رقم الحديث يجب أن يكون عددًا صحيحًا")
  .positive("رقم الحديث يجب أن يكون أكبر من صفر")
  .max(100000, "رقم الحديث كبير جدًا");

const hadithShape = {
  number: hadithNumber,
  chapterId: idSchema,
  text: z.string().max(100000, "نص الحديث طويل جدًا").default(""),
  originalIsnadText: z
    .string()
    .max(100000, "نص الإسناد الأصلي طويل جدًا")
    .default(""),
  propheticRelation: z.enum(["statement", "description", "action", "other", "unknown"]).default("unknown"),
  isnads: z.array(isnadInputSchema).default([]),
  source: hadithSourceSchema.default({ edition: "", page: null }),
  status: hadithStatusSchema.default("draft"),
  notes: optionalText.default(""),
} as const;

const hadithUpdateShape = {
  number: hadithNumber.optional(),
  chapterId: idSchema.optional(),
  text: z.string().max(100000).optional(),
  originalIsnadText: z.string().max(100000).optional(),
  propheticRelation: z.enum(["statement", "description", "action", "other", "unknown"]).optional(),
  isnads: z.array(isnadInputSchema).optional(),
  source: hadithSourceSchema.optional(),
  status: hadithStatusSchema.optional(),
  notes: optionalText.optional(),
} as const;

export const hadithSchema = z
  .object({ id: idSchema, ...hadithShape, isnads: z.array(isnadSchema).default([]) })
  .strict();

export const hadithCreateSchema = z.object(hadithShape).strict();
export const hadithUpdateSchema = z.object(hadithUpdateShape).strict();

/* -------------------------------------------------------------------------- */
/* Dataset import / export                                                     */
/* -------------------------------------------------------------------------- */

export const datasetSchema = z
  .object({
    format: z.string().optional(),
    version: z.number().int().optional(),
    exportedAt: z.string().optional(),
    narrators: z.array(narratorSchema),
    chapters: z.array(chapterSchema),
    hadiths: z.array(hadithSchema),
  })
  .strict();

export const importRequestSchema = z
  .object({
    dataset: datasetSchema,
    confirm: z.literal(true),
  })
  .strict();

export const exportQuerySchema = z.object({
  collection: z.enum(["all", "narrators", "chapters", "hadiths"]).optional(),
});

export const DATASET_METADATA = {
  format: DATASET_FORMAT,
  version: 1,
} as const;
