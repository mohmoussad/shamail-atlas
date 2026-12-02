/* global Buffer, console */
import { performance } from "node:perf_hooks";
import { buildGraphAnalytics } from "../shared/dist/index.js";

const narrators = Array.from({ length: 220 }, (_, i) => ({ id: `n${i}`, name: `راو ${i}`, fullName: "", aliases: [], generation: i < 10 ? "companion" : "unknown", tabaqa: null, birthYear: null, deathYear: null, birthPlace: null, residence: [], biography: "", references: [], notes: "" }));
const chapters = Array.from({ length: 40 }, (_, i) => ({ id: `ch${i}`, number: i + 1, name: `باب ${i}`, notes: "" }));
const hadiths = Array.from({ length: 500 }, (_, i) => ({ id: `h${i}`, number: i + 1, chapterId: `ch${i % 40}`, text: "", originalIsnadText: "", status: "reviewed", notes: "", source: { edition: "", page: null }, isnads: Array.from({ length: 3 }, (_, j) => ({ id: `h${i}-i${j}`, narrators: [`n${100 + (i % 120)}`, `n${70 + ((i + j) % 30)}`, `n${40 + ((i + j * 3) % 30)}`, `n${10 + (i % 30)}`, `n${i % 10}`], notes: "", termination: "prophet" })) }));
const started = performance.now();
const analytics = buildGraphAnalytics({ narrators, chapters, hadiths });
const generationMs = Math.round(performance.now() - started);
const bytes = Buffer.byteLength(JSON.stringify(analytics.graph));
console.log(JSON.stringify({ hadiths: hadiths.length, paths: analytics.graph.paths.length, nodes: analytics.graph.nodes.length, edges: analytics.graph.edges.length, generationMs, graphBytes: bytes }));
