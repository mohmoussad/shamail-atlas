import fs from "node:fs/promises";
import path from "node:path";
import { PUBLIC_DATA_FILES } from "@shamail/shared";

const assetName = /-[A-Za-z0-9_-]{8,}\.(?:js|css|woff2|png|svg|webp)(?:\.map)?$/;

/** Refuse deployment if Vite copied an unexpected public file into dist. */
export async function verifyPublicArtifact(distDir: string): Promise<string[]> {
  const files: string[] = [];
  async function walk(dir: string): Promise<void> {
    for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) await walk(full);
      else if (entry.isFile()) files.push(path.relative(distDir, full).replaceAll("\\", "/"));
      else throw new Error(`Unexpected deployment entry: ${full}`);
    }
  }
  await walk(distDir);
  const expectedData = PUBLIC_DATA_FILES.map((name) => `data/${name}`);
  for (const required of ["index.html", "favicon.svg", ...expectedData]) {
    if (!files.includes(required)) throw new Error(`Public artifact is missing ${required}`);
  }
  const unexpected = files.filter((name) =>
    name !== "index.html" &&
    name !== "favicon.svg" &&
    !expectedData.includes(name as (typeof expectedData)[number]) &&
    !(name.startsWith("assets/") && !name.slice(7).includes("/") && assetName.test(name)),
  );
  if (unexpected.length) throw new Error(`Unapproved public artifact files: ${unexpected.join(", ")}`);
  return files.sort();
}
