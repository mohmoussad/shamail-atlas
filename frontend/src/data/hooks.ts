import { useCallback, useEffect, useRef, useState } from "react";
import type { BackupInfo } from "@shamail/shared";
import { useDataProvider } from "./context";
import type { ReadProvider } from "./types";

export interface DataQueryState<T> {
  data: T | null;
  loading: boolean;
  error: unknown;
  reload: () => void;
}

/**
 * Provider-backed query. `key` identifies the resource and its parameters; the
 * selector performs the typed read. Selectors are kept in a ref so inline
 * functions do not restart the request on every render.
 */
export function useDataQuery<T>(
  key: string | null,
  select: (reads: ReadProvider) => Promise<T>,
): DataQueryState<T> {
  const { reads } = useDataProvider();
  const selectRef = useRef(select);
  selectRef.current = select;

  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(key));
  const [error, setError] = useState<unknown>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (!key) {
      setData(null);
      setLoading(false);
      setError(null);
      return;
    }

    let active = true;
    setLoading(true);
    setError(null);

    selectRef
      .current(reads)
      .then((result) => {
        if (active) setData(result);
      })
      .catch((requestError: unknown) => {
        if (active) setError(requestError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [key, reads, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, loading, error, reload };
}

export function useNarrators() {
  return useDataQuery("narrators", (reads) => reads.listNarrators());
}

export function useNarrator(id: string | null) {
  return useDataQuery(id ? `narrator:${id}` : null, (reads) =>
    reads.getNarrator(id as string),
  );
}

export function useChapters() {
  return useDataQuery("chapters", (reads) => reads.listChapters());
}

export function useHadiths() {
  return useDataQuery("hadiths", (reads) => reads.listHadiths());
}

export function useHadith(id: string | null) {
  return useDataQuery(id ? `hadith:${id}` : null, (reads) =>
    reads.getHadith(id as string),
  );
}

export function useStatistics() {
  return useDataQuery("statistics", (reads) => reads.getStatistics());
}

export function useNarratorStatistics(id: string | null) {
  return useDataQuery(id ? `narrator-statistics:${id}` : null, (reads) =>
    reads.getNarratorStatistics(id as string),
  );
}

export function useDuplicateNarrators() {
  return useDataQuery("duplicate-narrators", (reads) =>
    reads.getDuplicateNarrators(),
  );
}

export function useBackups() {
  const { writes } = useDataProvider();
  return useDataQuery<BackupInfo[]>(writes ? "backups" : null, () =>
    writes ? writes.listBackups() : Promise.resolve([]),
  );
}
