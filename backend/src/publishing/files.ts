import fs from "node:fs/promises";
import path from "node:path";
import { writeJsonAtomic, writeTextAtomic } from "../lib/atomicFile.js";

/**
 * Copies legacy data/*.json into data/source/*.json when the new layout is
 * introduced. It never overwrites an existing source file and never deletes the
 * legacy file, so an interrupted migration is safe to rerun.
 */
export async function migrateLegacySourceFiles(
  sourceDir: string,
): Promise<string[]> {
  const migrated: string[] = [];
  if (path.basename(path.resolve(sourceDir)) !== "source") return migrated;

  const legacyDir = path.dirname(path.resolve(sourceDir));
  await fs.mkdir(sourceDir, { recursive: true });

  for (const name of ["narrators.json", "chapters.json", "hadiths.json"]) {
    const target = path.join(sourceDir, name);
    const legacy = path.join(legacyDir, name);
    try {
      await fs.access(target);
      continue;
    } catch {
      // Target does not exist yet; check the legacy location.
    }
    try {
      await fs.copyFile(legacy, target);
      migrated.push(name);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }

  return migrated;
}

export interface GeneratedWriteEntry {
  fileName: string;
  value: unknown;
}

/**
 * Writes generated files as a small transaction: old contents are kept in
 * memory and restored if any write fails, so a later file cannot leave the
 * generated directory half updated.
 */
export async function writeGeneratedFiles(
  generatedDir: string,
  entries: GeneratedWriteEntry[],
): Promise<void> {
  await fs.mkdir(generatedDir, { recursive: true });

  const previous = new Map<string, string | null>();
  for (const entry of entries) {
    const filePath = path.join(generatedDir, entry.fileName);
    try {
      previous.set(entry.fileName, await fs.readFile(filePath, "utf8"));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        previous.set(entry.fileName, null);
      } else {
        throw error;
      }
    }
  }

  const written: string[] = [];
  try {
    for (const entry of entries) {
      await writeJsonAtomic(path.join(generatedDir, entry.fileName), entry.value);
      written.push(entry.fileName);
    }
  } catch (error) {
    const rollbackErrors: Error[] = [];
    for (const fileName of written.reverse()) {
      const filePath = path.join(generatedDir, fileName);
      const oldContent = previous.get(fileName) ?? null;
      try {
        if (oldContent === null) {
          await fs.rm(filePath, { force: true });
        } else {
          await writeTextAtomic(filePath, oldContent);
        }
      } catch (rollbackError) {
        rollbackErrors.push(new Error(`Could not restore ${filePath}`, { cause: rollbackError }));
      }
    }
    if (rollbackErrors.length > 0) {
      throw new AggregateError(
        [error, ...rollbackErrors],
        "Generated data write failed and rollback was incomplete. Run validate:data before using or publishing these files.",
      );
    }
    throw error;
  }
}
