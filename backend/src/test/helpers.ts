import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import type { Express } from "express";
import type { Chapter, Dataset, Hadith, Narrator } from "@shamail/shared";
import { createApp } from "../app.js";
import type { DataStore } from "../store/jsonStore.js";

const temporaryRoots: string[] = [];

export interface TestContext {
  app: Express;
  store: DataStore;
  root: string;
  dataDir: string;
  backupsDir: string;
}

export async function createTestContext(
  existing?: { root?: string; dataDir: string; backupsDir: string },
): Promise<TestContext> {
  const root = existing?.root ?? (await fs.mkdtemp(path.join(os.tmpdir(), "shamail-atlas-test-")));
  if (!existing) temporaryRoots.push(root);
  const dataDir = existing?.dataDir ?? path.join(root, "data");
  const backupsDir = existing?.backupsDir ?? path.join(root, "backups");
  const { app, store } = await createApp({ dataDir, backupsDir });
  return { app, store, root, dataDir, backupsDir };
}

export async function cleanupTestContexts(): Promise<void> {
  await Promise.all(
    temporaryRoots.splice(0).map((root) =>
      fs.rm(root, { recursive: true, force: true }).catch(() => undefined),
    ),
  );
}

export async function createChapterViaApi(
  app: Express,
  number: number,
  name = `باب ${number}`,
): Promise<Chapter> {
  const response = await request(app)
    .post("/api/chapters")
    .send({ number, name })
    .expect(201);
  return response.body as Chapter;
}

export async function createNarratorViaApi(
  app: Express,
  input: Record<string, unknown>,
): Promise<Narrator> {
  const response = await request(app)
    .post("/api/narrators")
    .send(input)
    .expect(201);
  return response.body as Narrator;
}

export async function createHadithViaApi(
  app: Express,
  input: Record<string, unknown>,
): Promise<Hadith> {
  const response = await request(app)
    .post("/api/hadiths")
    .send(input)
    .expect(201);
  return response.body as Hadith;
}

export function makeNarrator(
  id: string,
  name: string,
  overrides: Partial<Narrator> = {},
): Narrator {
  return {
    id,
    name,
    fullName: "",
    aliases: [],
    generation: "unknown",
    tabaqa: null,
    birthYear: null,
    deathYear: null,
    birthPlace: null,
    residence: [],
    biography: "",
    references: [],
    notes: "",
    ...overrides,
  };
}

export function makeChapter(
  id: string,
  number: number,
  name = `باب ${number}`,
): Chapter {
  return { id, number, name, notes: "" };
}

export function makeHadith(
  id: string,
  number: number,
  chapterId: string,
  isnads: Array<{ id: string; narrators: string[] }> = [],
  status: "draft" | "reviewed" | "verified" = "draft",
): Hadith {
  return {
    id,
    number,
    chapterId,
    text: "",
    originalIsnadText: "",
    propheticRelation: "unknown",
    isnads: isnads.map((isnad) => ({
      ...isnad,
      notes: "",
      termination: "unknown",
    })),
    source: { edition: "", page: null },
    status,
    notes: "",
  };
}

export function makeDataset(overrides: Partial<Dataset> = {}): Dataset {
  return {
    narrators: [],
    chapters: [],
    hadiths: [],
    ...overrides,
  };
}
