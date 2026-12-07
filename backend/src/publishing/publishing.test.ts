import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  calculateStatistics,
  type Chapter,
  type Hadith,
  type Narrator,
} from "@shamail/shared";
import { generateData } from "./generate.js";
import { validatePublishedData } from "./validate.js";
import { preparePublicData } from "./preparePublic.js";
import { hashSourceFiles } from "./source.js";
import { migrateLegacySourceFiles, writeGeneratedFiles } from "./files.js";
import { verifyPublicArtifact } from "./verifyArtifact.js";

const roots: string[] = [];

async function createWorkspace() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "shamail-publishing-"));
  roots.push(root);
  const sourceDir = path.join(root, "data", "source");
  const generatedDir = path.join(root, "data", "generated");
  const publicDir = path.join(root, "public", "data");
  await fs.mkdir(sourceDir, { recursive: true });
  return { root, sourceDir, generatedDir, publicDir };
}

const narrator: Narrator = {
  id: "n001",
  name: "أبو هريرة",
  fullName: "عبد الرحمن بن صخر الدوسي",
  aliases: [],
  generation: "companion",
  tabaqa: 1,
  birthYear: null,
  deathYear: 57,
  birthPlace: null,
  residence: [],
  biography: "",
  references: [],
  notes: "",
};

const chapter: Chapter = {
  id: "ch001",
  number: 1,
  name: "باب الخلق",
  notes: "",
};

function makeHadith(
  id: string,
  number: number,
  status: Hadith["status"],
): Hadith {
  return {
    id,
    number,
    chapterId: chapter.id,
    text: `نص الحديث ${number}`,
    originalIsnadText: "",
    propheticRelation: "unknown",
    isnads: [
      {
        id: `${id}-i01`,
        narrators: [narrator.id],
        notes: "",
        termination: "companion",
      },
    ],
    source: { edition: "", page: null },
    status,
    notes: "",
  };
}

async function writeSource(
  sourceDir: string,
  data: { narrators?: Narrator[]; chapters?: Chapter[]; hadiths?: Hadith[] },
) {
  await fs.writeFile(
    path.join(sourceDir, "narrators.json"),
    JSON.stringify(data.narrators ?? [narrator], null, 2) + "\n",
    "utf8",
  );
  await fs.writeFile(
    path.join(sourceDir, "chapters.json"),
    JSON.stringify(data.chapters ?? [chapter], null, 2) + "\n",
    "utf8",
  );
  await fs.writeFile(
    path.join(sourceDir, "hadiths.json"),
    JSON.stringify(
      data.hadiths ?? [makeHadith("h001", 1, "reviewed")],
      null,
      2,
    ) + "\n",
    "utf8",
  );
}

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => fs.rm(root, { recursive: true, force: true })),
  );
});

describe("data generation and validation", () => {
  it("generates statistics and metadata that match the publishable source", async () => {
    const { sourceDir, generatedDir } = await createWorkspace();
    await writeSource(sourceDir, {
      hadiths: [makeHadith("h001", 1, "reviewed"), makeHadith("h002", 2, "draft")],
    });

    const result = await generateData({
      sourceDir,
      generatedDir,
      now: new Date("2026-01-01T00:00:00.000Z"),
    });

    expect(result.sourceSummary.hadiths).toBe(2);
    expect(result.publishedSummary.hadiths).toBe(1);
    expect(result.metadata.hadithCount).toBe(1);
    expect(result.metadata.generatedAt).toBe("2026-01-01T00:00:00.000Z");
    expect(result.metadata.sourceHash).toBe(await hashSourceFiles(sourceDir));

    const statistics = JSON.parse(
      await fs.readFile(path.join(generatedDir, "statistics.json"), "utf8"),
    );
    expect(statistics.totals.hadiths).toBe(1);
    expect(statistics.statusCounts.draft).toBe(0);

    const report = await validatePublishedData({ sourceDir, generatedDir });
    expect(report.ok).toBe(true);
    expect(report.warnings.join(" ")).toContain("draft");
  });

  it("is deterministic for unchanged input and an explicit timestamp", async () => {
    const { sourceDir, generatedDir } = await createWorkspace();
    await writeSource(sourceDir, {});
    const options = {
      sourceDir,
      generatedDir,
      now: new Date("2026-02-02T02:02:02.000Z"),
    };

    await generateData(options);
    const firstStatistics = await fs.readFile(
      path.join(generatedDir, "statistics.json"),
      "utf8",
    );
    const firstMetadata = await fs.readFile(
      path.join(generatedDir, "metadata.json"),
      "utf8",
    );

    await generateData(options);
    expect(
      await fs.readFile(path.join(generatedDir, "statistics.json"), "utf8"),
    ).toBe(firstStatistics);
    expect(
      await fs.readFile(path.join(generatedDir, "metadata.json"), "utf8"),
    ).toBe(firstMetadata);
  });

  it("detects stale generated data after the source changes", async () => {
    const { sourceDir, generatedDir } = await createWorkspace();
    await writeSource(sourceDir, {});
    await generateData({ sourceDir, generatedDir });

    await writeSource(sourceDir, {
      hadiths: [makeHadith("h001", 1, "reviewed"), makeHadith("h002", 2, "verified")],
    });

    const report = await validatePublishedData({ sourceDir, generatedDir });
    expect(report.ok).toBe(false);
    expect(report.errors.join(" ")).toContain("npm run generate:data");
    expect(report.errors.join(" ")).toContain("source dataset changed");
  });

  it("reports missing generated files with a regeneration instruction", async () => {
    const { sourceDir, generatedDir } = await createWorkspace();
    await writeSource(sourceDir, {});

    const report = await validatePublishedData({ sourceDir, generatedDir });
    expect(report.ok).toBe(false);
    expect(report.errors.join(" ")).toContain("Generated file is missing");
  });

  it("never rewrites existing generated files when the source is invalid", async () => {
    const { sourceDir, generatedDir } = await createWorkspace();
    await writeSource(sourceDir, {});
    await generateData({ sourceDir, generatedDir });
    const before = await fs.readFile(
      path.join(generatedDir, "statistics.json"),
      "utf8",
    );

    await fs.writeFile(
      path.join(sourceDir, "hadiths.json"),
      JSON.stringify([{ id: "broken" }], null, 2),
      "utf8",
    );

    await expect(generateData({ sourceDir, generatedDir })).rejects.toThrow();
    expect(
      await fs.readFile(path.join(generatedDir, "statistics.json"), "utf8"),
    ).toBe(before);
  });

  it("rejects unsupported generator and schema versions without modifying files", async () => {
    const { sourceDir, generatedDir } = await createWorkspace();
    await writeSource(sourceDir, {});
    await generateData({ sourceDir, generatedDir });
    const metadataPath = path.join(generatedDir, "metadata.json");
    const original = await fs.readFile(metadataPath, "utf8");
    const metadata = JSON.parse(original);
    await fs.writeFile(metadataPath, JSON.stringify({ ...metadata, schemaVersion: 999, generatorVersion: 999 }));
    const changed = await fs.readFile(metadataPath, "utf8");
    const report = await validatePublishedData({ sourceDir, generatedDir });
    expect(report.ok).toBe(false);
    expect(report.errors.join(" ")).toContain("schema version");
    expect(report.errors.join(" ")).toContain("generator version");
    expect(await fs.readFile(metadataPath, "utf8")).toBe(changed);
  });

  it("restores previous generated output when a later write fails", async () => {
    const { generatedDir } = await createWorkspace();
    await fs.mkdir(generatedDir, { recursive: true });
    const previous = '{"valid":true}\n';
    await fs.writeFile(path.join(generatedDir, "statistics.json"), previous);
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    await expect(writeGeneratedFiles(generatedDir, [
      { fileName: "statistics.json", value: { valid: false } },
      { fileName: "metadata.json", value: circular },
    ])).rejects.toThrow();
    expect(await fs.readFile(path.join(generatedDir, "statistics.json"), "utf8")).toBe(previous);
  });

  it("migrates legacy source without overwriting existing source files", async () => {
    const { root, sourceDir } = await createWorkspace();
    const legacyDir = path.join(root, "data");
    await fs.writeFile(path.join(legacyDir, "narrators.json"), '[{"id":"old"}]\n');
    await fs.writeFile(path.join(sourceDir, "narrators.json"), '[{"id":"new"}]\n');
    await fs.writeFile(path.join(legacyDir, "chapters.json"), '[]\n');
    expect(await migrateLegacySourceFiles(sourceDir)).toEqual(["chapters.json"]);
    expect(await fs.readFile(path.join(sourceDir, "narrators.json"), "utf8")).toBe('[{"id":"new"}]\n');
    expect(await fs.readFile(path.join(legacyDir, "chapters.json"), "utf8")).toBe('[]\n');
  });
});

describe("public data preparation", () => {
  it("rejects unapproved deployment files", async () => {
    const { root } = await createWorkspace();
    const dist = path.join(root, "dist");
    await fs.mkdir(path.join(dist, "data"), { recursive: true });
    await fs.mkdir(path.join(dist, "assets"));
    await fs.writeFile(path.join(dist, "index.html"), "<html></html>");
    await fs.writeFile(path.join(dist, "favicon.svg"), "<svg></svg>");
    for (const file of ["chapters", "hadiths", "narrators", "statistics", "metadata", "graph", "narrator-statistics", "chapter-statistics"]) {
      await fs.writeFile(path.join(dist, "data", `${file}.json`), "[]");
    }
    await fs.writeFile(path.join(dist, "assets", "index-abcdefgh.js"), "");
    expect(await verifyPublicArtifact(dist)).toHaveLength(11);
    await fs.writeFile(path.join(dist, ".env"), "SECRET=example");
    await expect(verifyPublicArtifact(dist)).rejects.toThrow(/Unapproved/);
  });
  it("writes only the allowlist, excludes drafts, and clears obsolete files", async () => {
    const { sourceDir, generatedDir, publicDir } = await createWorkspace();
    await writeSource(sourceDir, {
      hadiths: [makeHadith("h001", 1, "reviewed"), makeHadith("h002", 2, "draft")],
    });
    await generateData({ sourceDir, generatedDir });

    await fs.mkdir(publicDir, { recursive: true });
    await fs.writeFile(path.join(publicDir, "obsolete.json"), "{}", "utf8");

    const result = await preparePublicData({ sourceDir, generatedDir, outputDir: publicDir });
    expect(result.publishedSummary.hadiths).toBe(1);
    expect(result.files.sort()).toEqual([
      "chapter-statistics.json",
      "chapters.json",
      "graph.json",
      "hadiths.json",
      "metadata.json",
      "narrator-statistics.json",
      "narrators.json",
      "statistics.json",
    ]);

    const entries = (await fs.readdir(publicDir)).sort();
    expect(entries).toEqual(result.files);

    const publishedHadiths = JSON.parse(
      await fs.readFile(path.join(publicDir, "hadiths.json"), "utf8"),
    );
    expect(publishedHadiths).toHaveLength(1);
    expect(publishedHadiths[0].status).toBe("reviewed");
  });

  it("refuses to prepare public data when generated files are stale", async () => {
    const { sourceDir, generatedDir, publicDir } = await createWorkspace();
    await writeSource(sourceDir, {});
    await generateData({ sourceDir, generatedDir });
    await writeSource(sourceDir, {
      hadiths: [makeHadith("h001", 1, "reviewed"), makeHadith("h002", 2, "reviewed")],
    });

    await expect(
      preparePublicData({ sourceDir, generatedDir, outputDir: publicDir }),
    ).rejects.toThrow(/cannot be published|stale/i);
    await expect(fs.access(publicDir)).rejects.toThrow();
  });

  it("matches statistics computed directly from the publishable dataset", async () => {
    const { sourceDir, generatedDir, publicDir } = await createWorkspace();
    const hadiths = [makeHadith("h001", 1, "verified"), makeHadith("h002", 2, "draft")];
    await writeSource(sourceDir, { hadiths });
    await generateData({ sourceDir, generatedDir });
    await preparePublicData({ sourceDir, generatedDir, outputDir: publicDir });

    const published = {
      narrators: [narrator],
      chapters: [chapter],
      hadiths: hadiths.filter((hadith) => hadith.status === "verified"),
    };
    const statistics = JSON.parse(
      await fs.readFile(path.join(publicDir, "statistics.json"), "utf8"),
    );
    expect(statistics).toEqual(calculateStatistics(published));
  });
});
