import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Box, Button, FormControl, InputLabel, MenuItem, Select, Stack, TextField, Typography } from "@mui/material";
import { Link, useSearchParams } from "react-router-dom";
import type { GraphData, GraphEdge, GraphNode } from "@shamail/shared";
import type { Core, LayoutOptions } from "cytoscape";
import { matchesArabicQuery } from "@shamail/shared";
import { useAppMode } from "../data/context";

type Bundle = { graph: GraphData | null; stale?: boolean };
type Mode = "all" | "companion" | "narrator" | "hadith" | "chapter" | "routes";
const modes: Record<Mode, string> = { all: "شبكة الأسانيد الكاملة", companion: "أسانيد الصحابي", narrator: "شبكة الراوي", hadith: "أسانيد الحديث", chapter: "أسانيد الباب", routes: "أبرز طرق الرواية" };
const dataUrl = `${import.meta.env.BASE_URL}data/graph.json`;

export function GraphPage() {
  const appMode = useAppMode();
  const [params, setParams] = useSearchParams();
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>((params.get("mode") as Mode) || "all");
  const [selectedId, setSelectedId] = useState(params.get("id") || "");
  const [search, setSearch] = useState("");
  const [minimumCount, setMinimumCount] = useState(2);
  const [metric, setMetric] = useState<"distinctHadithCount" | "isnadPathCount">("distinctHadithCount");
  const [pathId, setPathId] = useState("");
  const [selection, setSelection] = useState<GraphNode | GraphEdge | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const graph = bundle?.graph;
  useEffect(() => {
    const url = appMode === "admin" ? "/api/graph" : dataUrl;
    fetch(url).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); }).then((data: Bundle | GraphData) => setBundle(appMode === "admin" ? data as Bundle : { graph: data as GraphData })).catch((e: Error) => setError(e.message));
  }, [appMode]);
  useEffect(() => { const requestedMode = params.get("mode"); if (requestedMode && requestedMode in modes) setMode(requestedMode as Mode); setSelectedId(params.get("id") || ""); }, [params]);
  const paths = useMemo(() => {
    if (!graph) return [];
    const scoped = mode === "all" ? graph.paths : mode === "routes" ? graph.paths.filter((p) => p.edgeIds.some((id) => (graph.edges.find((e) => e.id === id)?.distinctHadithCount ?? 0) >= minimumCount)) : graph.paths.filter((p) => mode === "hadith" ? p.hadithId === selectedId : mode === "chapter" ? p.chapterId === selectedId : p.nodeIds.includes(selectedId));
    return search ? scoped.filter((p) => p.nodeIds.some((id) => graph.nodes.some((n) => n.id === id && matchesArabicQuery(n.label, search)))) : scoped;
  }, [graph, mode, selectedId, search, minimumCount]);
  const visible = useMemo(() => {
    const nodeIds = new Set(paths.flatMap((p) => p.nodeIds));
    const edgeIds = new Set(paths.flatMap((p) => p.edgeIds));
    const count = (id: string, kind: "node" | "edge") => { const relevant = paths.flatMap((p) => (kind === "node" ? p.nodeIds : p.edgeIds).filter((value) => value === id).map(() => p)); return { distinctHadithCount: new Set(relevant.map((p) => p.hadithId)).size, isnadPathCount: new Set(relevant.map((p) => p.id)).size, occurrenceCount: relevant.length }; };
    return { nodes: (graph?.nodes ?? []).filter((n) => nodeIds.has(n.id)).map((n) => ({ ...n, ...count(n.id, "node") })), edges: (graph?.edges ?? []).filter((e) => edgeIds.has(e.id)).map((e) => ({ ...e, ...count(e.id, "edge") })) };
  }, [graph, paths]);
  useEffect(() => {
    if (!host.current || !graph || bundle?.stale) return;
    let active = true;
    Promise.all([import("cytoscape"), import("cytoscape-elk")]).then(([cytoscapeModule, elkModule]) => {
      if (!active || !host.current) return;
      const cytoscape = cytoscapeModule.default;
      cytoscape.use(elkModule.default);
      cy.current?.destroy();
      const instance = cytoscape({ container: host.current, elements: [
        ...visible.nodes.map((n) => ({ data: { id: n.id, label: n.label, weight: n[metric], kind: n.type, generation: n.generation } })),
        ...visible.edges.filter((e) => visible.nodes.some((n) => n.id === e.source) && visible.nodes.some((n) => n.id === e.target)).map((e) => ({ data: { id: e.id, source: e.source, target: e.target, weight: e[metric] } })),
      ], style: [
        { selector: "node", style: { label: "data(label)", "background-color": "#497766", color: "#19382f", "font-size": 11, "text-valign": "bottom", "text-margin-y": 6, width: "mapData(weight, 0, 20, 24, 60)", height: "mapData(weight, 0, 20, 24, 60)" } },
        { selector: "node[generation = 'companion']", style: { "background-color": "#c19a52" } },
        { selector: "node[kind = 'prophet']", style: { "background-color": "#265c75" } },
        { selector: "edge", style: { width: "mapData(weight, 0, 20, 2, 9)", "line-color": "#9aab9e", "target-arrow-color": "#9aab9e", "target-arrow-shape": "triangle", "curve-style": "bezier" } },
        { selector: ".dim", style: { opacity: 0.15 } }, { selector: ".highlight", style: { "background-color": "#db7839", "line-color": "#db7839", "target-arrow-color": "#db7839", opacity: 1 } },
      ], layout: { name: "elk", elk: { algorithm: "layered", "elk.direction": "DOWN" } } as LayoutOptions });
      instance.on("tap", "node, edge", (event) => { const id = event.target.id() as string; setSelection(visible.nodes.find((n) => n.id === id) ?? visible.edges.find((e) => e.id === id) ?? null); });
      cy.current = instance;
    }).catch((e: Error) => setError(e.message));
    return () => { active = false; cy.current?.destroy(); cy.current = null; };
  }, [graph, visible, bundle?.stale, metric]);
  useEffect(() => { const instance = cy.current; if (!instance) return; instance.elements().removeClass("dim highlight"); if (pathId) { const path = graph?.paths.find((p) => p.id === pathId); if (path) { instance.elements().addClass("dim"); [...path.nodeIds, ...path.edgeIds].forEach((id) => instance.getElementById(id).removeClass("dim").addClass("highlight")); } } }, [pathId, graph, visible]);
  const options = mode === "hadith" ? Object.keys(graph?.hadithToPaths ?? {}) : mode === "chapter" ? Object.keys(graph?.chapterToPaths ?? {}) : (graph?.nodes ?? []).filter((n) => n.narratorId && (mode !== "companion" || n.generation === "companion")).map((n) => n.id);
  const label = (id: string) => graph?.nodes.find((n) => n.id === id)?.label ?? id;
  const exportFile = (name: string, content: string, mime: string) => { const anchor = document.createElement("a"); const url = URL.createObjectURL(new Blob([content], { type: mime })); anchor.href = url; anchor.download = name; anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); };
  const exportJson = () => exportFile("isnad-graph.json", JSON.stringify({ scope: appMode, mode, selectedId, paths, nodes: visible.nodes, edges: visible.edges }, null, 2), "application/json");
  if (error) return <Alert severity="error">تعذر تحميل الخريطة: {error}</Alert>;
  if (!bundle) return <Typography>جار تحميل الخريطة…</Typography>;
  if (bundle.stale) return <Alert severity="warning">بيانات الرسم المحلي قديمة أو غير موجودة. شغّل npm run generate:data ثم حدّث الصفحة.</Alert>;
  return <Stack spacing={2}>
    <Typography variant="h4">خريطة الأسانيد</Typography>
    {bundle.stale && <Alert severity="warning">بيانات الرسم المحلي قديمة أو غير موجودة. شغّل npm run generate:data ثم حدّث الصفحة.</Alert>}
    <Typography color="text.secondary">اتجاه الأسهم من مصدر الرواية إلى جهة المصنِّف. الخطوط تمثل وصلات مسجلة؛ الإسناد الكامل هو الطريق الأصلي المحدد أدناه.</Typography>
    <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
      <FormControl sx={{ minWidth: 220 }} size="small"><InputLabel>وضع الخريطة</InputLabel><Select label="وضع الخريطة" value={mode} onChange={(e) => { setMode(e.target.value as Mode); setSelectedId(""); setPathId(""); setParams({ mode: e.target.value }); }}>{Object.entries(modes).map(([key, value]) => <MenuItem key={key} value={key}>{value}</MenuItem>)}</Select></FormControl>
      {mode !== "all" && mode !== "routes" && <FormControl sx={{ minWidth: 220 }} size="small"><InputLabel>اختر</InputLabel><Select label="اختر" value={selectedId} onChange={(e) => { setSelectedId(e.target.value); setParams({ mode, id: e.target.value }); }}>{options.map((id) => <MenuItem key={id} value={id}>{label(id)}</MenuItem>)}</Select></FormControl>}
      <TextField size="small" label="بحث عن راوٍ" value={search} onChange={(e) => setSearch(e.target.value)} />
      {mode === "routes" && <TextField size="small" type="number" label="الحد الأدنى للأحاديث" value={minimumCount} onChange={(e) => setMinimumCount(Math.max(1, Number(e.target.value) || 1))} sx={{ width: 170 }} />}
      <FormControl size="small" sx={{ minWidth: 150 }}><InputLabel>مقياس العرض</InputLabel><Select label="مقياس العرض" value={metric} onChange={(e) => setMetric(e.target.value as typeof metric)}><MenuItem value="distinctHadithCount">الأحاديث</MenuItem><MenuItem value="isnadPathCount">الطرق</MenuItem></Select></FormControl>
      <Button onClick={() => cy.current?.zoom(cy.current.zoom() * 1.25)}>تكبير</Button><Button onClick={() => cy.current?.zoom(cy.current.zoom() / 1.25)}>تصغير</Button><Button onClick={() => cy.current?.fit()}>ملاءمة</Button>
    </Stack>
    <Typography>المعروض: {visible.nodes.length} راوٍ/عقدة، {visible.edges.length} وصلة، {paths.length} طريق أصلي</Typography>
    <Box ref={host} aria-label="رسم الأسانيد" sx={{ height: { xs: 420, md: "65vh" }, bgcolor: "#faf9f5", border: "1px solid #ddd", borderRadius: 2 }} />
    {!paths.length && <Alert severity="info">لا توجد أسانيد مسجلة في هذا العرض.</Alert>}
    <Stack direction="row" spacing={1}><Button onClick={() => { if (cy.current) { const anchor = document.createElement("a"); anchor.href = cy.current.png({ output: "base64uri", full: false }); anchor.download = "isnad-graph.png"; anchor.click(); } }}>تصدير PNG</Button><Button onClick={exportJson}>تصدير JSON</Button></Stack>
    <FormControl size="small"><InputLabel>الطريق الأصلي</InputLabel><Select label="الطريق الأصلي" value={pathId} onChange={(e) => setPathId(e.target.value)}><MenuItem value="">لا شيء</MenuItem>{paths.map((p) => <MenuItem key={p.id} value={p.id}>{p.hadithId} — {p.isnadId}</MenuItem>)}</Select></FormControl>
    {pathId && <Typography>{graph?.paths.find((p) => p.id === pathId)?.writtenNarratorIds.map(label).join(" ← ")}</Typography>}
    {selection && <Box sx={{ p: 2, border: "1px solid #ddd", borderRadius: 2 }}><Typography variant="h6">{"label" in selection ? selection.label : `${label(selection.source)} ← ${label(selection.target)}`}</Typography><Typography>الأحاديث: {selection.distinctHadithCount} · الطرق: {selection.isnadPathCount} · مرات الورود: {selection.occurrenceCount}</Typography>{"narratorId" in selection && selection.narratorId && <Button component={Link} to={`/narrators/${selection.narratorId}`}>عرض صفحة الراوي</Button>}{"pathIds" in selection && selection.pathIds.map((id) => <Button key={id} onClick={() => setPathId(id)}>{id}</Button>)}</Box>}
    <Typography color="text.secondary">الإحصاءات تصف السجلات الحالية فقط؛ كثرة الرواية لا تثبت توثيق الراوي أو صحة الحديث. علاقات الشيوخ والتلاميذ محصورة في الأسانيد المسجلة.</Typography>
  </Stack>;
}
