import { describe, expect, it } from "vitest";
import { parseAppMode, resolveBuildAppMode } from "./appMode";

describe("application mode", () => {
  it("defaults to admin when nothing is configured", () => {
    expect(parseAppMode(undefined)).toBe("admin");
    expect(parseAppMode(null)).toBe("admin");
    expect(parseAppMode("")).toBe("admin");
  });

  it("accepts the two explicit modes", () => {
    expect(parseAppMode("admin")).toBe("admin");
    expect(parseAppMode("public")).toBe("public");
  });

  it("rejects unknown values instead of guessing", () => {
    expect(() => parseAppMode("preview")).toThrow(/Invalid VITE_APP_MODE/);
    expect(() => parseAppMode("Public")).toThrow(/Invalid VITE_APP_MODE/);
  });

  it("cannot build the public target with admin mode", () => {
    expect(resolveBuildAppMode("public", undefined)).toBe("public");
    expect(resolveBuildAppMode("public", "public")).toBe("public");
    expect(() => resolveBuildAppMode("public", "admin")).toThrow(
      /public build requires/,
    );
    expect(resolveBuildAppMode("production", "admin")).toBe("admin");
  });
});
