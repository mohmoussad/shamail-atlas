import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Paper,
  Popover,
  Select,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Link, useSearchParams } from "react-router-dom";
import type { GraphData, GraphNode } from "@shamail/shared";
import type { Core, LayoutOptions, NodeSingular } from "cytoscape";
import { GENERATION_LABELS, matchesArabicQuery } from "@shamail/shared";
import { useAppMode } from "../data/context";
import { useChapters, useHadiths } from "../data/hooks";

type Bundle = { graph: GraphData | null; stale?: boolean };
type Mode = "all" | "companion" | "chapter";
const modes: Record<Mode, string> = {
  all: "خريطة الأسانيد الكاملة",
  companion: "أسانيد الصحابي",
  chapter: "أسانيد الباب",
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

function sizeLabelsForZoom(instance: Core) {
  const zoom = instance.zoom();
  instance.nodes().style({
    "font-size": Math.max(14, 11 / zoom),
    "text-max-width": Math.max(125, 62 / zoom),
    "text-margin-y": Math.max(9, 8 / zoom),
  });
}

function highlightHadith(instance: Core, paths: GraphData["paths"], hadithId: string) {
  instance.elements().removeClass("dim highlight");
  const selectedPaths = paths.filter((path) => path.hadithId === hadithId);
  if (!selectedPaths.length) return;
  instance.elements().addClass("dim");
  for (const path of selectedPaths) {
    for (const id of [...path.nodeIds, ...path.edgeIds]) {
      instance.getElementById(id).removeClass("dim").addClass("highlight");
    }
  }
}

export function GraphPage() {
  const appMode = useAppMode();
  const [params, setParams] = useSearchParams();
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<Mode>(() => {
    const requestedMode = params.get("mode");
    return requestedMode && requestedMode in modes ? requestedMode as Mode : "all";
  });
  const [selectedId, setSelectedId] = useState(params.get("id") || "");
  const [search, setSearch] = useState("");
  const metric = "distinctHadithCount";
  const [hadithSearch, setHadithSearch] = useState("");
  const [selectedHadithId, setSelectedHadithId] = useState("");
  const [selection, setSelection] = useState<GraphNode | null>(null);
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(
    null,
  );
  const host = useRef<HTMLDivElement>(null);
  const cy = useRef<Core | null>(null);
  const graph = bundle?.graph;
  const hadithsQuery = useHadiths();
  const chaptersQuery = useChapters();
  const hadithMatches = useMemo(() => {
    const query = hadithSearch.trim();
    if (!query) return [];
    return (hadithsQuery.data ?? []).filter(
      (hadith) =>
        String(hadith.number).includes(query) ||
        matchesArabicQuery(hadith.text, query),
    );
  }, [hadithSearch, hadithsQuery.data]);
  const selectedHadith = hadithsQuery.data?.find((hadith) => hadith.id === selectedHadithId);
  const selectedHadithPaths = graph?.paths.filter((path) => path.hadithId === selectedHadithId) ?? [];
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
    setMode(requestedMode && requestedMode in modes ? requestedMode as Mode : "all");
    setSelectedId(params.get("id") || "");
  }, [params]);
  const paths = useMemo(() => {
    if (!graph) return [];
    const scoped = selectedHadithId
      ? graph.paths.filter((p) => p.hadithId === selectedHadithId)
      : mode === "all"
        ? graph.paths
        : graph.paths.filter((p) =>
            mode === "chapter"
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
  }, [graph, mode, selectedId, search, selectedHadithId]);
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
    let resizeObserver: ResizeObserver | null = null;
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;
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
              "elk.layered.spacing.nodeNodeBetweenLayers": "125",
              "elk.layered.spacing.edgeNodeBetweenLayers": "60",
            },
          } as LayoutOptions,
        });
        instance.on("layoutstop", () => {
          balanceLayers(instance);
          fitGraph(instance);
          sizeLabelsForZoom(instance);
          highlightHadith(instance, paths, selectedHadithId);
        });
        instance.on("zoom", () => sizeLabelsForZoom(instance));
        instance.on("zoom pan", () => setAnchor(null));
        instance.on("tap", "node", (event) => {
          const id = event.target.id() as string;
          const selected = visible.nodes.find((n) => n.id === id) ?? null;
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
        resizeObserver = new ResizeObserver(() => {
          if (resizeTimer) clearTimeout(resizeTimer);
          resizeTimer = setTimeout(() => {
            if (active && cy.current === instance) fitGraph(instance);
          }, 120);
        });
        resizeObserver.observe(host.current);
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      active = false;
      resizeObserver?.disconnect();
      if (resizeTimer) clearTimeout(resizeTimer);
      cy.current?.destroy();
      cy.current = null;
    };
  }, [graph, visible, bundle?.stale, metric, paths, selectedHadithId]);
  useEffect(() => {
    setSelection(null);
    setAnchor(null);
  }, [mode, selectedId, search]);
  useEffect(() => {
    if (selectedHadithId && !graph?.paths.some((path) => path.hadithId === selectedHadithId)) {
      setSelectedHadithId("");
    }
  }, [selectedHadithId, graph]);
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
    highlightHadith(instance, paths, selectedHadithId);
  }, [selectedHadithId, paths, visible]);
  const options =
    mode === "chapter"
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
  const chapterLabel = (id: string) => {
    const chapter = chaptersQuery.data?.find((item) => item.id === id);
    return chapter ? `${chapter.number} — ${chapter.name}` : id;
  };
  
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
      <Stack direction={{ xs: "column", md: "row" }} spacing={1} sx={{ flexWrap: "wrap", rowGap: 1 }}>
        <FormControl sx={{ minWidth: 220 }} size="small">
          <InputLabel>وضع الخريطة</InputLabel>
          <Select
            label="وضع الخريطة"
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as Mode);
              setSelectedId("");
              setSelectedHadithId("");
              setHadithSearch("");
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
        {mode !== "all" && (
          <FormControl sx={{ minWidth: 220 }} size="small">
            <InputLabel>اختر</InputLabel>
            <Select
              label="اختر"
              value={selectedId}
              onChange={(e) => {
                setSelectedId(e.target.value);
                setSelectedHadithId("");
                setHadithSearch("");
                setParams({ mode, id: e.target.value });
              }}
            >
              {options.map((id) => (
                <MenuItem key={id} value={id}>
                  {mode === "chapter" ? chapterLabel(id) : label(id)}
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
        <Box sx={{ position: "relative", minWidth: { md: 260 }, flex: 1 }}>
          <TextField
            label="بحث عن حديث"
            placeholder="رقم الحديث أو جزء من متنه"
            value={hadithSearch}
            onChange={(event) => {
              setHadithSearch(event.target.value);
              setSelectedHadithId("");
            }}
            fullWidth
            inputProps={{ dir: "rtl" }}
          />
          {hadithSearch.trim() && !selectedHadithId && (
            <Paper
              dir="rtl"
              sx={{ position: "absolute", top: "100%", right: 0, left: 0, zIndex: 10, p: 1, maxHeight: 260, overflowY: "auto", boxShadow: 4 }}
            >
              {hadithsQuery.loading && <Typography>جار تحميل الأحاديث…</Typography>}
              {Boolean(hadithsQuery.error) && <Alert severity="error">تعذر تحميل الأحاديث.</Alert>}
              {!hadithsQuery.loading && !hadithsQuery.error && !hadithMatches.length && (
                <Typography color="text.secondary">لا توجد أحاديث مطابقة.</Typography>
              )}
              {hadithMatches.map((hadith) => (
                <Button
                  key={hadith.id}
                  onClick={() => {
                    setSearch("");
                    setSelectedHadithId(hadith.id);
                  }}
                  sx={{ display: "block", width: "100%", textAlign: "right", whiteSpace: "normal", direction: "rtl" }}
                >
                  حديث {hadith.number} — {hadith.text.slice(0, 110)}{hadith.text.length > 110 ? "…" : ""}
                </Button>
              ))}
            </Paper>
          )}
        </Box>
        <Button onClick={() => cy.current?.zoom(cy.current.zoom() * 1.25)}>
          تكبير
        </Button>
        <Button onClick={() => cy.current?.zoom(cy.current.zoom() / 1.25)}>
          تصغير
        </Button>
        <Button onClick={() => cy.current && fitGraph(cy.current)}>ملاءمة</Button>
      </Stack>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: selectedHadith ? "minmax(0, 1fr) minmax(0, 1fr)" : "1fr" }, gap: 2, alignItems: "start" }}>
        <Box
          ref={host}
          aria-label="رسم الأسانيد"
          sx={{
            minWidth: 0,
            height: { xs: 480, md: "75vh" },
            bgcolor: "#faf9f5",
            border: "1px solid #ddd",
            borderRadius: 2,
          }}
        />
        {selectedHadith && (
          <Stack spacing={1.5} sx={{ minWidth: 0, maxHeight: { md: "75vh" }, overflowY: "auto" }}>
            <Paper sx={{ p: 2, border: "1px solid", borderColor: "divider" }}>
              <Typography fontWeight={700}>متن الحديث {selectedHadith.number}</Typography>
              <Typography sx={{ mt: 0.5 }}>{selectedHadith.text}</Typography>
            </Paper>
            <Paper sx={{ p: 2, border: "1px solid", borderColor: "divider" }}>
              <Typography variant="h6">أسانيد الحديث</Typography>
              <Stack spacing={1.5} sx={{ mt: 1 }}>
                {selectedHadithPaths.map((path, index) => (
                  <Box key={path.id} sx={{ borderTop: "1px solid", borderColor: "divider", pt: 1.5 }}>
                    <Typography fontWeight={700}>السند {index + 1}</Typography>
                    <Typography>{path.originalIsnadText || path.writtenNarratorIds.map(label).join(" ← ")}</Typography>
                  </Box>
                ))}
                {!selectedHadithPaths.length && <Typography color="text.secondary">لا توجد أسانيد مرسومة لهذا الحديث.</Typography>}
              </Stack>
            </Paper>
          </Stack>
        )}
      </Box>
      {!paths.length && (
        <Alert severity="info">لا توجد أسانيد مسجلة في هذا العرض.</Alert>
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
                {selection.label}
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
                      to={`/hadiths?narrator=${selection.narratorId}`}
                    >
                      عرض أحاديث الراوي
                    </Button>
                  </>
                )}
            </>
          </Stack>
        )}
      </Popover>
    </Stack>
  );
}
