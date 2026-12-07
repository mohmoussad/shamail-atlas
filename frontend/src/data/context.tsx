import { createContext, useContext, type ReactNode } from "react";
import type {
  AppMode,
  DataProvider,
  ReadProvider,
  WriteProvider,
} from "./types";

const DataProviderContext = createContext<DataProvider | null>(null);

export function AppDataProvider({
  provider,
  children,
}: {
  provider: DataProvider;
  children: ReactNode;
}) {
  return (
    <DataProviderContext.Provider value={provider}>
      {children}
    </DataProviderContext.Provider>
  );
}

export function useDataProvider(): DataProvider {
  const provider = useContext(DataProviderContext);
  if (!provider) {
    throw new Error(
      "DataProvider is missing. Wrap the app in AppDataProvider.",
    );
  }
  return provider;
}

export function useAppMode(): AppMode {
  return useDataProvider().mode;
}

export function useReads(): ReadProvider {
  return useDataProvider().reads;
}

/** Null in public mode; pages use this to hide all mutation UI. */
export function useWrites(): WriteProvider | null {
  return useDataProvider().writes ?? null;
}

/** Admin-only pages fail clearly if mounted without write capabilities. */
export function useRequiredWrites(): WriteProvider {
  const writes = useWrites();
  if (!writes) {
    throw new Error(
      "This screen requires admin mode with a write-capable provider.",
    );
  }
  return writes;
}
