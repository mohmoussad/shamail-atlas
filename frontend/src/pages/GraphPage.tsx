import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Popover,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Link, useSearchParams } from "react-router-dom";
import type { GraphData, GraphEdge, GraphNode } from "@shamail/shared";
import type { Core, LayoutOptions, NodeSingular } from "cytoscape";
import { GENERATION_LABELS, matchesArabicQuery } from "@shamail/shared";
import { useAppMode } from "../data/context";

type Bundle = { graph: GraphData | null; stale?: boolean };
type Mode = "all" | "companion" | "narrator" | "hadith" | "chapter" | "routes";
const modes: Record<Mode, string> = {
  all: "خريطة الأسانيد الكاملة",
  companion: "أسانيد الصحابي",
  narrator: "شبكة الراوي",
  hadith: "أسانيد الحديث",
  chapter: "أسانيد الباب",
  routes: "أبرز طرق الرواية",
};
const dataUrl = `${import.meta.env.BASE_URL}data/graph.json`;

function balanceLayers(instance: Core) {
  const rows: NodeSingular[][] = [];
  const nodes = instance.nodes().toArray().sort((a, b) => a.position("y") - b.position("y"));
  if (!nodes.length) return;
  const prophet = instance.getElementById("virtual:prophet");
  const bounds = instance.nodes().boundingBox();
  const centerX = prophet.nonempty()
    ? prophet.position("x")
    : (bounds.x1 + bounds.x2) / 2;
  for (const node of nodes) {
    const row = rows.find(
      (group) => Math.abs(group[0].position("y") - node.position("y")) < 45,
    );
    if (row) row.push(node);
    else rows.push([node]);
  }
  instance.batch(() => {
    for (const row of rows) {
      const left = Math.min(...row.map((node) => node.position("x")));
      const right = Math.max(...row.map((node) => node.position("x")));
      const offset = Math.max(
        -80,
        Math.min(80, (centerX - (left + right) / 2) * 0.5),
      );
      for (const node of row) node.position("x", node.position("x") + offset);
    }
  });
}

function fitGraph(instance: Core) {
  instance.resize();
  instance.fit(undefined, 55);
}

export function GraphPage() {
  const appMode = useAppMode();
  const [params, setParams] = useSearchParams();
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>((params.get("mode") as Mode) || "all");
  const [selectedId, setSelectedId] = useState(params.get("id") || "");
  const [search, setSearch] = useState("");
  const [minimumCount, setMinimumCount] = useState(2);
  const [metric, setMetric] = useState<
    "distinctHadithCount" | "isnadPathCount"
  >("distinctHadithCount");
  const [pathId, setPathId] = useState("");
  const [selection, setSelection] = useState<GraphNode | GraphEdge | null>(
    null,
  );
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(
    null,
  );
  const host = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const graph = bundle?.graph;
  useEffect(() => {
    const url = appMode === "admin" ? "/api/graph" : dataUrl;
    fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then((data: Bundle | GraphData) =>
        setBundle(
          appMode === "admin" ? (data as Bundle) : { graph: data as GraphData },
        ),
      )
      .catch((e: Error) => setError(e.message));
  }, [appMode]);
  useEffect(() => {
    const requestedMode = params.get("mode");
    if (requestedMode && requestedMode in modes) setMode(requestedMode as Mode);
    setSelectedId(params.get("id") || "");
  }, [params]);
  const paths = useMemo(() => {
    if (!graph) return [];
    const scoped =
      mode === "all"
        ? graph.paths
        : mode === "routes"
          ? graph.paths.filter((p) =>
              p.edgeIds.some(
                (id) =>
                  (graph.edges.find((e) => e.id === id)?.distinctHadithCount ??
                    0) >= minimumCount,
              ),
            )
          : graph.paths.filter((p) =>
              mode === "hadith"
                ? p.hadithId === selectedId
                : mode === "chapter"
                  ? p.chapterId === selectedId
                  : p.nodeIds.includes(selectedId),
            );
    return search
      ? scoped.filter((p) =>
          p.nodeIds.some((id) =>
            graph.nodes.some(
              (n) => n.id === id && matchesArabicQuery(n.label, search),
            ),
          ),
        )
      : scoped;
  }, [graph, mode, selectedId, search, minimumCount]);
  const visible = useMemo(() => {
    const nodeIds = new Set(paths.flatMap((p) => p.nodeIds));
    const edgeIds = new Set(paths.flatMap((p) => p.edgeIds));
    for (const edge of graph?.edges ?? [])
      if (
        edge.type === "descriptive" &&
        edge.pathIds.some((id) => paths.some((p) => p.id === id))
      ) {
        edgeIds.add(edge.id);
        nodeIds.add(edge.source);
        nodeIds.add(edge.target);
      }
    const count = (id: string, kind: "node" | "edge") => {
      const relevant = paths.flatMap((p) =>
        (kind === "node" ? p.nodeIds : p.edgeIds)
          .filter((value) => value === id)
          .map(() => p),
      );
      return {
        distinctHadithCount: new Set(relevant.map((p) => p.hadithId)).size,
        isnadPathCount: new Set(relevant.map((p) => p.id)).size,
        occurrenceCount: relevant.length,
      };
    };
    return {
      nodes: (graph?.nodes ?? [])
        .filter((n) => nodeIds.has(n.id))
        .map((n) =>
          n.type === "prophet" ? n : { ...n, ...count(n.id, "node") },
        ),
      edges: (graph?.edges ?? [])
        .filter((e) => edgeIds.has(e.id))
        .map((e) =>
          e.type === "descriptive" ? e : { ...e, ...count(e.id, "edge") },
        ),
    };
  }, [graph, paths]);
  useEffect(() => {
    if (!host.current || !graph || bundle?.stale) return;
    let active = true;
    Promise.all([import("cytoscape"), import("cytoscape-elk")])
      .then(([cytoscapeModule, elkModule]) => {
        if (!active || !host.current) return;
        const cytoscape = cytoscapeModule.default;
        cytoscape.use(elkModule.default);
        cy.current?.destroy();
        const instance = cytoscape({
          container: host.current,
          elements: [
            ...visible.nodes.map((n) => ({
              data: {
                id: n.id,
                label: n.label,
                weight: n[metric],
                kind: n.type,
                generation: n.generation,
              },
            })),
            ...visible.edges
              .filter(
                (e) =>
                  visible.nodes.some((n) => n.id === e.source) &&
                  visible.nodes.some((n) => n.id === e.target),
              )
              .map((e) => ({
                data: {
                  id: e.id,
                  source: e.source,
                  target: e.target,
                  weight: e[metric],
                  kind: e.type,
                },
              })),
          ],
          style: [
            {
              selector: "node",
              style: {
                label: "data(label)",
                "background-color": "#497766",
                color: "#19382f",
                "font-size": 14,
                "font-family": "Tahoma, Arial, sans-serif",
                "text-wrap": "wrap",
                "text-max-width": "125px",
                "text-valign": "bottom",
                "text-margin-y": 9,
                width: "mapData(weight, 0, 20, 24, 60)",
                height: "mapData(weight, 0, 20, 24, 60)",
              },
            },
            {
              selector: "node[generation = 'companion']",
              style: { "background-color": "#c19a52" },
            },
            {
              selector: "node[kind = 'prophet']",
              style: { "background-color": "#265c75" },
            },
            {
              selector: "node:selected",
              style: { "border-width": 3, "border-color": "#db7839" },
            },
            {
              selector: "edge",
              style: {
                width: "mapData(weight, 0, 20, 2, 9)",
                "line-color": "#9aab9e",
                "target-arrow-color": "#9aab9e",
                "target-arrow-shape": "triangle",
                "curve-style": "bezier",
              },
            },
            {
              selector: "edge[kind = 'descriptive']",
              style: {
                width: 3,
                "line-color": "#c19a52",
                "line-style": "dashed",
                "target-arrow-shape": "none",
              },
            },
            {
              selector: "edge:selected",
              style: {
                "line-color": "#db7839",
                "overlay-opacity": 0.12,
                "overlay-padding": 12,
              },
            },
            { selector: ".dim", style: { opacity: 0.15 } },
            {
              selector: ".highlight",
              style: {
                "background-color": "#db7839",
                "line-color": "#db7839",
                "target-arrow-color": "#db7839",
                opacity: 1,
              },
            },
          ],
          layout: {
            name: "elk",
            fit: false,
            padding: 55,
            elk: {
              algorithm: "layered",
              "elk.direction": "DOWN",
              "elk.spacing.nodeNode": "110",
              "elk.layered.spacing.nodeNodeBetweenLayers": "75",
              "elk.layered.spacing.edgeNodeBetweenLayers": "45",
            },
          } as LayoutOptions,
        });
        instance.on("layoutstop", () => {
          balanceLayers(instance);
          fitGraph(instance);
        });
        instance.on("zoom pan", () => setAnchor(null));
        instance.on("tap", "node, edge", (event) => {
          const id = event.target.id() as string;
          const selected =
            visible.nodes.find((n) => n.id === id) ??
            visible.edges.find((e) => e.id === id) ??
            null;
          if (!selected || selected.type === "prophet") {
            setSelection(null);
            setAnchor(null);
            return;
          }
          const rect = host.current?.getBoundingClientRect();
          if (!rect) return;
          const point = event.renderedPosition;
          setSelection(selected);
          setAnchor({ left: rect.left + point.x, top: rect.top + point.y });
        });
        instance.on("tap", (event) => {
          if (event.target === instance) {
            setAnchor(null);
            setSelection(null);
          }
        });
        cy.current = instance;
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      active = false;
      cy.current?.destroy();
      cy.current = null;
    };
  }, [graph, visible, bundle?.stale, metric]);
  useEffect(() => {
    setSelection(null);
    setAnchor(null);
  }, [mode, selectedId, search, minimumCount]);
  useEffect(() => {
    if (pathId && !paths.some((path) => path.id === pathId)) setPathId("");
  }, [pathId, paths]);
  useEffect(() => {
    if (!anchor) return;
    const closeOutside = (event: MouseEvent) => {
      if (!(event.target as Element).closest(".MuiPopover-paper")) {
        setAnchor(null);
        setSelection(null);
      }
    };
    const closeOnResize = () => {
      setAnchor(null);
      setSelection(null);
    };
    document.addEventListener("mousedown", closeOutside);
    window.addEventListener("resize", closeOnResize);
    return () => {
      document.removeEventListener("mousedown", closeOutside);
      window.removeEventListener("resize", closeOnResize);
    };
  }, [anchor]);
  useEffect(() => {
    const instance = cy.current;
    if (!instance) return;
    instance.elements().removeClass("dim highlight");
    if (pathId) {
      const path = graph?.paths.find((p) => p.id === pathId);
      if (path) {
        instance.elements().addClass("dim");
        [...path.nodeIds, ...path.edgeIds].forEach((id) =>
          instance.getElementById(id).removeClass("dim").addClass("highlight"),
        );
      }
    }
  }, [pathId, graph, visible]);
  const options =
    mode === "hadith"
      ? Object.keys(graph?.hadithToPaths ?? {})
      : mode === "chapter"
        ? Object.keys(graph?.chapterToPaths ?? {})
        : (graph?.nodes ?? [])
            .filter(
              (n) =>
                n.narratorId &&
                (mode !== "companion" || n.generation === "companion"),
            )
            .map((n) => n.id);
  const label = (id: string) =>
    graph?.nodes.find((n) => n.id === id)?.label ?? id;
  const exportFile = (name: string, content: string, mime: string) => {
    const anchor = document.createElement("a");
    const url = URL.createObjectURL(new Blob([content], { type: mime }));
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const exportJson = () =>
    exportFile(
      "isnad-graph.json",
      JSON.stringify(
        {
          scope: appMode,
          mode,
          selectedId,
          paths,
          nodes: visible.nodes,
          edges: visible.edges,
        },
        null,
        2,
      ),
      "application/json",
    );

  
  if (error) return <Alert severity="error">تعذر تحميل الخريطة: {error}</Alert>;
  if (!bundle) return <Typography>جار تحميل الخريطة…</Typography>;
  if (bundle.stale)
    return (
      <Alert severity="warning">
        بيانات الرسم المحلي قديمة أو غير موجودة. شغّل npm run generate:data ثم
        حدّث الصفحة.
      </Alert>
    );
  return (
    <Stack spacing={2}>
      <Typography variant="h4">خريطة الأسانيد</Typography>
      {bundle.stale && (
        <Alert severity="warning">
          بيانات الرسم المحلي قديمة أو غير موجودة. شغّل npm run generate:data ثم
          حدّث الصفحة.
        </Alert>
      )}
      <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
        <FormControl sx={{ minWidth: 220 }} size="small">
          <InputLabel>وضع الخريطة</InputLabel>
          <Select
            label="وضع الخريطة"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              setSelectedId("");
              setPathId("");
              setParams({ mode: e.target.value });
            }}
          >
            {Object.entries(modes).map(([key, value]) => (
              <MenuItem key={key} value={key}>
                {value}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        {mode !== "all" && mode !== "routes" && (
          <FormControl sx={{ minWidth: 220 }} size="small">
            <InputLabel>اختر</InputLabel>
            <Select
              label="اختر"
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setParams({ mode, id: e.target.value });
              }}
            >
              {options.map((id) => (
                <MenuItem key={id} value={id}>
                  {label(id)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        )}
        <TextField
          size="small"
          label="بحث عن راوٍ"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        {mode === "routes" && (
          <TextField
            size="small"
            type="number"
            label="الحد الأدنى للأحاديث"
            value={minimumCount}
            onChange={(e) =>
              setMinimumCount(Math.max(1, Number(e.target.value) || 1))
            }
            sx={{ width: 170 }}
          />
        )}
        <Button onClick={() => cy.current?.zoom(cy.current.zoom() * 1.25)}>
          تكبير
        </Button>
        <Button onClick={() => cy.current?.zoom(cy.current.zoom() / 1.25)}>
          تصغير
        </Button>
        <Button onClick={() => cy.current && fitGraph(cy.current)}>ملاءمة</Button>
      </Stack>
      <Box
        ref={host}
        aria-label="رسم الأسانيد"
        sx={{
          height: { xs: 480, md: "75vh" },
          bgcolor: "#faf9f5",
          border: "1px solid #ddd",
          borderRadius: 2,
        }}
      />
      {!paths.length && (
        <Alert severity="info">لا توجد أسانيد مسجلة في هذا العرض.</Alert>
      )}
      <Stack direction="row" spacing={1}>
        <Button
          onClick={() => {
            if (cy.current) {
              const anchor = document.createElement("a");
              anchor.href = cy.current.png({
                output: "base64uri",
                full: false,
              });
              anchor.download = "isnad-graph.png";
              anchor.click();
            }
          }}
        >
          تصدير PNG
        </Button>
        <Button onClick={exportJson}>تصدير JSON</Button>
      </Stack>
      <FormControl size="small">
        <InputLabel>الطريق الأصلي</InputLabel>
        <Select
          label="الطريق الأصلي"
          value={pathId}
          onChange={(e) => setPathId(e.target.value)}
        >
          <MenuItem value="">لا شيء</MenuItem>
          {paths.map((p) => (
            <MenuItem key={p.id} value={p.id}>
              {p.hadithId} — {p.isnadId}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {pathId && (
        <Typography>
          {graph?.paths.find((p) => p.id === pathId)?.originalIsnadText ||
            graph?.paths
              .find((p) => p.id === pathId)
              ?.writtenNarratorIds.map(label)
              .join(" ← ")}
        </Typography>
      )}
      <Popover
        open={Boolean(selection && anchor)}
        anchorReference="anchorPosition"
        anchorPosition={
          anchor
            ? {
                top:
                  anchor.top +
                  (anchor.top > window.innerHeight * 0.55 ? -14 : 14),
                left:
                  anchor.left +
                  (anchor.left > window.innerWidth * 0.55 ? -14 : 14),
              }
            : { top: 0, left: 0 }
        }
        onClose={() => {
          setAnchor(null);
          setSelection(null);
        }}
        disableScrollLock
        hideBackdrop
        sx={{ pointerEvents: "none" }}
        slotProps={{
          paper: {
            sx: {
              pointerEvents: "auto",
              width: { xs: "min(90vw, 360px)", sm: 380 },
              maxHeight: "60vh",
              overflowY: "auto",
              p: 2,
              border: "1px solid #c7d5ca",
              borderRadius: 2,
              boxShadow: 5,
              direction: "rtl",
            },
            onWheel: (event) => event.stopPropagation(),
          },
        }}
        transformOrigin={{
          vertical:
            anchor && anchor.top > window.innerHeight * 0.55 ? "bottom" : "top",
          horizontal:
            anchor && anchor.left > window.innerWidth * 0.55 ? "right" : "left",
        }}
      >
        {selection && (
          <Stack spacing={1}>
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="flex-start"
            >
              <Typography variant="h6">
                {"label" in selection
                  ? selection.label
                  : `${label(selection.source)} ← ${label(selection.target)}`}
              </Typography>
              <IconButton
                aria-label="إغلاق التفاصيل"
                onClick={() => {
                  setAnchor(null);
                  setSelection(null);
                }}
              >
                ×
              </IconButton>
            </Stack>
            {"narratorId" in selection ? (
              <>
                <Typography dir="rtl">
                {GENERATION_LABELS[selection.generation as keyof typeof GENERATION_LABELS] ?? "غير محدد"}
                </Typography>
                {selection.narratorId && (
                  <>
                    <Typography dir="rtl">
                      <strong>الأحاديث</strong>: {selection.distinctHadithCount} · <strong>الطرق</strong>:{" "}
                      {selection.isnadPathCount} · <strong>مرات الورود</strong>:{" "}
                      {selection.occurrenceCount}
                    </Typography>
                    <Typography dir="rtl">
                      <strong>الشيوخ المباشرون</strong>:{" "}
                      {visible.edges
                        .filter(
                          (edge) =>
                            edge.type === "transmission" &&
                            edge.target === selection.id &&
                            edge.source !== "virtual:prophet",
                        )
                        .map((edge) => label(edge.source))
                        .join("، ") || "لا يوجد"}
                    </Typography>
                    <Typography dir="rtl">
                      <strong>التلاميذ المباشرون</strong>:{" "}
                      {visible.edges
                        .filter(
                          (edge) =>
                            edge.type === "transmission" &&
                            edge.source === selection.id,
                        )
                        .map((edge) => label(edge.target))
                        .join("، ") || "لا يوجد"}
                    </Typography>
                    <Button
                      component={Link}
                      to={`/narrators/${selection.narratorId}`}
                    >
                      عرض صفحة الراوي
                    </Button>
                    <Button
                      component={Link}
                      to={`/graph?mode=narrator&id=${selection.narratorId}`}
                    >
                      عرض شبكة الراوي
                    </Button>
                    <Button
                      component={Link}
                      to={`/hadiths?narrator=${selection.narratorId}`}
                    >
                      عرض أحاديث الراوي
                    </Button>
                  </>
                )}
              </>
            ) : (
              <>
                <Typography>
                  {selection.type === "descriptive"
                    ? "هذه علاقة وصف للنبي ﷺ من الراوي، وليست نقلًا مباشرًا ولا تثبت علاقة شيخ وتلميذ."
                    : "اتجاه النقل المسجل من المصدر إلى الراوي التالي."}
                </Typography>
                {selection.type === "transmission" && (
                  <Typography>
                    الأحاديث: {selection.distinctHadithCount} · الطرق:{" "}
                    {selection.isnadPathCount} · مرات الورود:{" "}
                    {selection.occurrenceCount}
                  </Typography>
                )}
              </>
            )}
          </Stack>
        )}
      </Popover>
      <Typography color="text.secondary">
        الإحصاءات تصف السجلات الحالية فقط؛ كثرة الرواية لا تثبت توثيق الراوي أو
        صحة الحديث. علاقات الشيوخ والتلاميذ محصورة في الأسانيد المسجلة.
      </Typography>
    </Stack>
  );
}
