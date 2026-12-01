export function generateId(
  prefix: string,
  existingIds: Iterable<string>,
  width = 3,
): string {
  const used = new Set(existingIds);
  let maximum = 0;
  const pattern = new RegExp(`^${escapeRegExp(prefix)}(\\d+)$`);

  for (const id of used) {
    const match = pattern.exec(id);
    if (match) {
      maximum = Math.max(maximum, Number.parseInt(match[1], 10));
    }
  }

  let next = maximum + 1;
  let candidate = `${prefix}${String(next).padStart(width, "0")}`;
  while (used.has(candidate)) {
    next += 1;
    candidate = `${prefix}${String(next).padStart(width, "0")}`;
  }
  return candidate;
}

export function generateIsnadId(
  hadithId: string,
  usedIds: Set<string>,
  startingIndex = 1,
): string {
  let index = startingIndex;
  let candidate = `${hadithId}-i${String(index).padStart(2, "0")}`;
  while (usedIds.has(candidate)) {
    index += 1;
    candidate = `${hadithId}-i${String(index).padStart(2, "0")}`;
  }
  usedIds.add(candidate);
  return candidate;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
