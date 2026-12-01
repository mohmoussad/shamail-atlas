import { randomBytes } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const sleep = (milliseconds: number) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

/**
 * Writes text to a temporary file in the same directory, flushes it, then
 * renames it over the target. Rename is atomic on POSIX and is implemented
 * with replace-existing semantics on Windows.
 */
export async function writeTextAtomic(
  filePath: string,
  content: string,
): Promise<void> {
  const directory = path.dirname(filePath);
  await fs.mkdir(directory, { recursive: true });

  const tempPath = path.join(
    directory,
    `.${path.basename(filePath)}.${process.pid}.${randomBytes(6).toString("hex")}.tmp`,
  );

  const handle = await fs.open(tempPath, "w");
  try {
    await handle.writeFile(content, "utf8");
    await handle.sync();
  } finally {
    await handle.close();
  }

  try {
    await replaceFile(tempPath, filePath);
  } catch (error) {
    await fs.rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
}

async function replaceFile(tempPath: string, filePath: string): Promise<void> {
  let lastError: unknown = null;

  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      await fs.rename(tempPath, filePath);
      return;
    } catch (error) {
      lastError = error;
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "EPERM" && code !== "EACCES" && code !== "EBUSY") {
        throw error;
      }
      await sleep(25 * (attempt + 1));
    }
  }

  // Windows may keep a transient lock on the destination. Remove it and retry
  // the rename; this is the documented fallback path where rename cannot
  // replace the destination atomically.
  try {
    await fs.rm(filePath, { force: true });
    await fs.rename(tempPath, filePath);
  } catch (error) {
    throw lastError ?? error;
  }
}

export function formatJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export async function writeJsonAtomic(
  filePath: string,
  value: unknown,
): Promise<void> {
  await writeTextAtomic(filePath, formatJson(value));
}
