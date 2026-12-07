export const APP_MODES = ["admin", "public"] as const;

export type AppMode = (typeof APP_MODES)[number];

/**
 * Single validation point for the build-time mode. Unknown values fail loudly
 * instead of silently selecting a provider.
 */
export function parseAppMode(value: unknown): AppMode {
  if (value === undefined || value === null || value === "") return "admin";
  if (value === "admin" || value === "public") return value;
  throw new Error(
    `Invalid VITE_APP_MODE "${String(value)}". Expected "admin" or "public".`,
  );
}

export function resolveBuildAppMode(
  buildMode: string,
  configuredMode: unknown,
): AppMode {
  const selected = parseAppMode(
    configuredMode ?? (buildMode === "public" ? "public" : "admin"),
  );
  if (buildMode === "public" && selected !== "public") {
    throw new Error('A public build requires VITE_APP_MODE="public".');
  }
  return selected;
}

declare const __APP_MODE__: string | undefined;

const rawMode = typeof __APP_MODE__ === "string" ? __APP_MODE__ : undefined;

/**
 * Mode is a build-time UI selection, not an authentication mechanism.
 * The backend is still the only writer and remains bound to localhost.
 */
export const appMode: AppMode = parseAppMode(rawMode);
