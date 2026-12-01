import {
  calculateNarratorStatistics,
  calculateStatistics,
  type NarratorStatistics,
  type Statistics,
} from "@shamail/shared";
import type { DataStore } from "../store/jsonStore.js";
import { NotFoundError } from "../lib/errors.js";

export { textPreview } from "@shamail/shared";

/**
 * The API deliberately reuses the same pure calculations as the static data
 * generator, so the admin dashboard and the published site cannot drift.
 */
export async function getStatistics(store: DataStore): Promise<Statistics> {
  const dataset = await store.readAll();
  return calculateStatistics(dataset);
}

export async function getNarratorStatistics(
  store: DataStore,
  narratorId: string,
): Promise<NarratorStatistics> {
  const dataset = await store.readAll();
  const statistics = calculateNarratorStatistics(dataset, narratorId);
  if (!statistics) {
    throw new NotFoundError("الراوي غير موجود.");
  }
  return statistics;
}
