import type { Dataset, IsnadTermination } from "./types.js";
import { z } from "zod";

export const PROPHET_NODE_ID = "virtual:prophet";
export const GRAPH_VERSION = 2;
export type Counts = { distinctHadithCount: number; isnadPathCount: number; occurrenceCount: number };
export type GraphNode = Counts & { id: string; narratorId: string | null; label: string; type: "prophet" | "narrator"; generation: string | null };
export type GraphEdge = Counts & { id: string; source: string; target: string; type: "transmission" | "descriptive"; pathIds: string[]; hadithIds: string[] };
export type GraphPath = { id: string; hadithId: string; isnadId: string; chapterId: string; nodeIds: string[]; edgeIds: string[]; termination: IsnadTermination; writtenNarratorIds: string[]; originalIsnadText: string };
export type GraphData = { version: number; nodes: GraphNode[]; edges: GraphEdge[]; paths: GraphPath[]; hadithToPaths: Record<string, string[]>; narratorToPaths: Record<string, string[]>; chapterToPaths: Record<string, string[]>; warnings: string[] };
export type RankedConnection = Counts & { edgeId: string; otherNarratorId: string };
export type NarratorAnalytic = Counts & { narratorId: string; hadithIds: string[]; chapterIds: string[]; teacherIds: string[]; studentIds: string[]; teachers: RankedConnection[]; students: RankedConnection[]; companionIds: string[]; pathIds: string[]; rankByHadith: number; rankByPath: number };
export type ChapterAnalytic = { chapterId: string; distinctHadithCount: number; isnadPathCount: number; narratorIds: string[]; companionIds: string[]; edgeIds: string[]; pathIds: string[]; frequentNarratorIds: string[]; frequentEdgeIds: string[] };
export type GraphSummary = { totalNodes: number; totalEdges: number; totalPaths: number; representedNarrators: number; representedCompanions: number; hadithsWithMultiplePaths: number; averageIsnadLength: number; minimumIsnadLength: number; maximumIsnadLength: number };
export type GraphAnalytics = { graph: GraphData; narrators: NarratorAnalytic[]; chapters: ChapterAnalytic[]; summary: GraphSummary };

const countSchema = z.object({ distinctHadithCount: z.number().int().nonnegative(), isnadPathCount: z.number().int().nonnegative(), occurrenceCount: z.number().int().nonnegative() });
export const graphSchema = z.object({
  version: z.literal(GRAPH_VERSION),
  nodes: z.array(countSchema.extend({ id: z.string(), narratorId: z.string().nullable(), label: z.string(), type: z.enum(["prophet", "narrator"]), generation: z.string().nullable() })),
  edges: z.array(countSchema.extend({ id: z.string(), source: z.string(), target: z.string(), type: z.enum(["transmission", "descriptive"]), pathIds: z.array(z.string()), hadithIds: z.array(z.string()) })),
  paths: z.array(z.object({ id: z.string(), hadithId: z.string(), isnadId: z.string(), chapterId: z.string(), nodeIds: z.array(z.string()), edgeIds: z.array(z.string()), termination: z.enum(["prophet", "companion", "successor", "other", "unknown"]), writtenNarratorIds: z.array(z.string()), originalIsnadText: z.string() })),
  hadithToPaths: z.record(z.string(), z.array(z.string())), narratorToPaths: z.record(z.string(), z.array(z.string())), chapterToPaths: z.record(z.string(), z.array(z.string())), warnings: z.array(z.string()),
});

export function graphEdgeId(source: string, target: string): string {
  return `edge:${source.length}:${source}${target.length}:${target}`;
}

/** Source records are compiler-to-source. Graph paths run source-to-compiler. */
export function buildGraphAnalytics(dataset: Dataset): GraphAnalytics {
  const narrators = new Map(dataset.narrators.map((n) => [n.id, n]));
  const chapters = new Set(dataset.chapters.map((c) => c.id));
  const paths: GraphPath[] = [];
  const warnings: string[] = [];
  const seenPathIds = new Set<string>();
  const nodeUse = new Map<string, { hadiths: Set<string>; paths: Set<string>; occurrences: number }>();
  const edgeUse = new Map<string, { source: string; target: string; hadiths: Set<string>; paths: Set<string>; occurrences: number }>();
  const descriptiveUse = new Map<string, { source: string; target: string; hadiths: Set<string>; paths: Set<string>; occurrences: number }>();
  const hadithToPaths: Record<string, string[]> = {};
  const narratorToPaths: Record<string, string[]> = {};
  const chapterToPaths: Record<string, string[]> = {};
  const addIndex = (index: Record<string, string[]>, key: string, value: string) => { const values = (index[key] ??= []); if (!values.includes(value)) values.push(value); };
  for (const hadith of [...dataset.hadiths].sort((a, b) => a.id.localeCompare(b.id))) {
    if (!chapters.has(hadith.chapterId)) throw new Error(`Missing chapter ${hadith.chapterId}`);
    for (const isnad of [...hadith.isnads].sort((a, b) => a.id.localeCompare(b.id))) {
      const id = `${hadith.id}:${isnad.id}`;
      if (seenPathIds.has(id)) throw new Error(`Duplicate path ${id}`);
      seenPathIds.add(id);
      for (const narratorId of isnad.narrators) if (!narrators.has(narratorId)) throw new Error(`Missing narrator ${narratorId}`);
      const repeated = new Set<string>();
      for (const narratorId of isnad.narrators) {
        if (repeated.has(narratorId)) warnings.push(`Repeated narrator ${narratorId} in ${id}`);
        repeated.add(narratorId);
      }
      const nodeIds = [...isnad.narrators].reverse();
      if (isnad.termination === "prophet") nodeIds.unshift(PROPHET_NODE_ID);
      const edgeIds = nodeIds.slice(0, -1).map((source, i) => graphEdgeId(source, nodeIds[i + 1]));
      paths.push({ id, hadithId: hadith.id, isnadId: isnad.id, chapterId: hadith.chapterId, nodeIds, edgeIds, termination: isnad.termination, writtenNarratorIds: [...isnad.narrators], originalIsnadText: hadith.originalIsnadText });
      addIndex(hadithToPaths, hadith.id, id);
      addIndex(chapterToPaths, hadith.chapterId, id);
      for (const nodeId of nodeIds) {
        const use = nodeUse.get(nodeId) ?? { hadiths: new Set<string>(), paths: new Set<string>(), occurrences: 0 };
        use.hadiths.add(hadith.id); use.paths.add(id); use.occurrences++; nodeUse.set(nodeId, use);
        if (nodeId !== PROPHET_NODE_ID) addIndex(narratorToPaths, nodeId, id);
      }
      edgeIds.forEach((edgeId, i) => {
        const use = edgeUse.get(edgeId) ?? { source: nodeIds[i], target: nodeIds[i + 1], hadiths: new Set<string>(), paths: new Set<string>(), occurrences: 0 };
        use.hadiths.add(hadith.id); use.paths.add(id); use.occurrences++; edgeUse.set(edgeId, use);
      });
      if ((hadith.propheticRelation === "description" || hadith.propheticRelation === "action") && isnad.termination === "companion" && nodeIds.length) {
        const companionId = nodeIds[0];
        const relationId = `descriptive:${companionId}`;
        const use = descriptiveUse.get(relationId) ?? { source: PROPHET_NODE_ID, target: companionId, hadiths: new Set<string>(), paths: new Set<string>(), occurrences: 0 };
        use.hadiths.add(hadith.id); use.paths.add(id); use.occurrences++; descriptiveUse.set(relationId, use);
        const prophetUse = nodeUse.get(PROPHET_NODE_ID) ?? { hadiths: new Set<string>(), paths: new Set<string>(), occurrences: 0 };
        prophetUse.hadiths.add(hadith.id); prophetUse.paths.add(id); prophetUse.occurrences++; nodeUse.set(PROPHET_NODE_ID, prophetUse);
      }
    }
  }
  const counts = (use: { hadiths: Set<string>; paths: Set<string>; occurrences: number }): Counts => ({ distinctHadithCount: use.hadiths.size, isnadPathCount: use.paths.size, occurrenceCount: use.occurrences });
  const nodes = [...nodeUse].sort(([a], [b]) => a.localeCompare(b)).map(([id, use]): GraphNode => ({ id, narratorId: id === PROPHET_NODE_ID ? null : id, label: id === PROPHET_NODE_ID ? "النبي ﷺ" : narrators.get(id)!.name, type: id === PROPHET_NODE_ID ? "prophet" : "narrator", generation: narrators.get(id)?.generation ?? null, ...counts(use) }));
  const edges: GraphEdge[] = [...edgeUse].sort(([a], [b]) => a.localeCompare(b)).map(([id, use]) => ({ id, source: use.source, target: use.target, type: "transmission", pathIds: [...use.paths].sort(), hadithIds: [...use.hadiths].sort(), ...counts(use) }));
  edges.push(...[...descriptiveUse].sort(([a], [b]) => a.localeCompare(b)).map(([id, use]) => ({ id, source: use.source, target: use.target, type: "descriptive" as const, pathIds: [...use.paths].sort(), hadithIds: [...use.hadiths].sort(), ...counts(use) })));
  const successors = new Map<string, string[]>();
  for (const edge of edges.filter((edge) => edge.type === "transmission")) (successors.get(edge.source) ?? (successors.set(edge.source, []), successors.get(edge.source)!)).push(edge.target);
  const colors = new Map<string, number>();
  const visit = (id: string): void => {
    colors.set(id, 1);
    for (const target of successors.get(id) ?? []) {
      if (colors.get(target) === 1) warnings.push(`Cycle detected at ${id} -> ${target}`);
      else if (!colors.has(target)) visit(target);
    }
    colors.set(id, 2);
  };
  for (const node of nodes) if (!colors.has(node.id)) visit(node.id);
  const graph: GraphData = { version: GRAPH_VERSION, nodes, edges, paths, hadithToPaths, narratorToPaths, chapterToPaths, warnings };
  const analytics = nodes.filter((n) => n.narratorId).map((node): NarratorAnalytic => {
    const related = paths.filter((p) => p.nodeIds.includes(node.id));
    const transmissionEdges = edges.filter((e) => e.type === "transmission");
    const teachers = new Set(transmissionEdges.filter((e) => e.target === node.id).map((e) => e.source).filter((id) => id !== PROPHET_NODE_ID));
    const students = new Set(transmissionEdges.filter((e) => e.source === node.id).map((e) => e.target));
    const connections = (direction: "teacher" | "student"): RankedConnection[] => transmissionEdges.filter((e) => direction === "teacher" ? e.target === node.id && e.source !== PROPHET_NODE_ID : e.source === node.id).map((e) => ({ edgeId: e.id, otherNarratorId: direction === "teacher" ? e.source : e.target, distinctHadithCount: e.distinctHadithCount, isnadPathCount: e.isnadPathCount, occurrenceCount: e.occurrenceCount })).sort((a, b) => b.distinctHadithCount - a.distinctHadithCount || a.otherNarratorId.localeCompare(b.otherNarratorId));
    return { narratorId: node.id, ...counts(nodeUse.get(node.id)!), hadithIds: [...new Set(related.map((p) => p.hadithId))].sort(), chapterIds: [...new Set(related.map((p) => p.chapterId))].sort(), teacherIds: [...teachers].sort(), studentIds: [...students].sort(), teachers: connections("teacher"), students: connections("student"), companionIds: [...new Set(related.flatMap((p) => p.nodeIds.filter((id) => narrators.get(id)?.generation === "companion")))].sort(), pathIds: [...new Set(related.map((p) => p.id))].sort(), rankByHadith: 0, rankByPath: 0 };
  });
  const rank = (metric: "distinctHadithCount" | "isnadPathCount", key: "rankByHadith" | "rankByPath") => [...analytics].sort((a, b) => b[metric] - a[metric] || a.narratorId.localeCompare(b.narratorId)).forEach((n, i) => { n[key] = i + 1; });
  rank("distinctHadithCount", "rankByHadith"); rank("isnadPathCount", "rankByPath");
  const chapterAnalytics = dataset.chapters.map((chapter): ChapterAnalytic => {
    const relevant = paths.filter((p) => p.chapterId === chapter.id);
    const narratorIds = [...new Set(relevant.flatMap((p) => p.nodeIds.filter((id) => id !== PROPHET_NODE_ID)))].sort();
    const edgeIds = [...new Set(relevant.flatMap((p) => p.edgeIds))].sort();
    const frequency = (id: string, kind: "node" | "edge") => new Set(relevant.filter((p) => (kind === "node" ? p.nodeIds : p.edgeIds).includes(id)).map((p) => p.hadithId)).size;
    return { chapterId: chapter.id, distinctHadithCount: new Set(relevant.map((p) => p.hadithId)).size, isnadPathCount: relevant.length, narratorIds, companionIds: narratorIds.filter((id) => narrators.get(id)?.generation === "companion"), edgeIds, pathIds: relevant.map((p) => p.id), frequentNarratorIds: [...narratorIds].sort((a, b) => frequency(b, "node") - frequency(a, "node") || a.localeCompare(b)).slice(0, 10), frequentEdgeIds: [...edgeIds].sort((a, b) => frequency(b, "edge") - frequency(a, "edge") || a.localeCompare(b)).slice(0, 10) };
  }).sort((a, b) => a.chapterId.localeCompare(b.chapterId));
  const lengths = paths.map((p) => p.writtenNarratorIds.length);
  const summary: GraphSummary = { totalNodes: nodes.length, totalEdges: edgeUse.size, totalPaths: paths.length, representedNarrators: nodes.filter((n) => n.narratorId).length, representedCompanions: nodes.filter((n) => n.generation === "companion").length, hadithsWithMultiplePaths: Object.values(hadithToPaths).filter((ids) => ids.length > 1).length, averageIsnadLength: lengths.length ? lengths.reduce((a, b) => a + b, 0) / lengths.length : 0, minimumIsnadLength: lengths.length ? Math.min(...lengths) : 0, maximumIsnadLength: lengths.length ? Math.max(...lengths) : 0 };
  return { graph, narrators: analytics.sort((a, b) => a.narratorId.localeCompare(b.narratorId)), chapters: chapterAnalytics, summary };
}
