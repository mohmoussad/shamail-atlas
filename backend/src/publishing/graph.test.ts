import { describe, expect, it } from "vitest";
import { buildGraphAnalytics, graphEdgeId, PROPHET_NODE_ID, type Dataset } from "@shamail/shared";

const narrators = ["tirmidhi", "qutayba", "ishaq", "man", "malik", "zinad", "araj", "hurayra"].map((id) => ({ id, name: id, fullName: "", aliases: [], generation: id === "hurayra" ? "companion" as const : "unknown" as const, tabaqa: null, birthYear: null, deathYear: null, birthPlace: null, residence: [], biography: "", references: [], notes: "" }));
const dataset: Dataset = { narrators, chapters: [{ id: "ch1", number: 1, name: "باب", notes: "" }], hadiths: [{ id: "h1", number: 1, chapterId: "ch1", text: "", originalIsnadText: "", status: "reviewed", notes: "", source: { edition: "", page: null }, isnads: [
  { id: "i1", narrators: ["tirmidhi", "qutayba", "malik", "zinad", "araj", "hurayra"], termination: "prophet", notes: "" },
  { id: "i2", narrators: ["tirmidhi", "ishaq", "man", "malik", "zinad", "araj", "hurayra"], termination: "prophet", notes: "" },
] }] };

describe("recorded isnad graph", () => {
  it("keeps both paths and merges shared directed edges without double-counting hadiths", () => {
    const { graph, narrators: analytics, summary } = buildGraphAnalytics(dataset);
    expect(graph.paths).toHaveLength(2);
    expect(graph.paths[0].nodeIds).toEqual([PROPHET_NODE_ID, "hurayra", "araj", "zinad", "malik", "qutayba", "tirmidhi"]);
    expect(graph.paths[1].writtenNarratorIds).toEqual(dataset.hadiths[0].isnads[1].narrators);
    const shared = graph.edges.find((edge) => edge.id === graphEdgeId("malik", "zinad"));
    expect(shared).toBeUndefined();
    expect(graph.edges.find((edge) => edge.id === graphEdgeId("zinad", "malik"))).toMatchObject({ distinctHadithCount: 1, isnadPathCount: 2, occurrenceCount: 2 });
    expect(graph.nodes.find((node) => node.id === "malik")).toMatchObject({ distinctHadithCount: 1, isnadPathCount: 2 });
    expect(analytics.find((n) => n.narratorId === "malik")?.teacherIds).toEqual(["zinad"]);
    expect(summary.hadithsWithMultiplePaths).toBe(1);
  });
  it("handles empty paths and rejects broken references", () => {
    expect(buildGraphAnalytics({ narrators: [], chapters: [], hadiths: [] }).summary.totalNodes).toBe(0);
    expect(() => buildGraphAnalytics({ ...dataset, narrators: [] })).toThrow(/Missing narrator/);
  });
  it("is deterministic and warns about repeated narrators", () => {
    expect(buildGraphAnalytics(dataset)).toEqual(buildGraphAnalytics(dataset));
    const repeated = structuredClone(dataset);
    repeated.hadiths[0].isnads[0].narrators.push("malik");
    expect(buildGraphAnalytics(repeated).graph.warnings).toContain("Repeated narrator malik in h1:i1");
  });
  it("reports cycles formed across recorded paths without constructing a synthetic path", () => {
    const cyclic = structuredClone(dataset);
    cyclic.hadiths[0].isnads[1].narrators = ["malik", "tirmidhi"];
    const graph = buildGraphAnalytics(cyclic).graph;
    expect(graph.warnings.some((warning) => warning.startsWith("Cycle detected"))).toBe(true);
    expect(graph.paths).toHaveLength(2);
    expect(graph.paths[1].writtenNarratorIds).toEqual(["malik", "tirmidhi"]);
  });
});
