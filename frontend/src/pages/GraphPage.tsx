import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  IconButton,
  Pagination,
  Paper,
  Popover,
  Stack,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import ZoomInIcon from "@mui/icons-material/ZoomIn";
import ZoomOutIcon from "@mui/icons-material/ZoomOut";
import CenterFocusStrongIcon from "@mui/icons-material/CenterFocusStrong";
import TextIncreaseIcon from "@mui/icons-material/TextIncrease";
import TextDecreaseIcon from "@mui/icons-material/TextDecrease";
import RestartAltIcon from "@mui/icons-material/RestartAlt";
import CloseIcon from "@mui/icons-material/Close";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import { Link, useSearchParams } from "react-router-dom";
import type { GraphData, GraphNode } from "@shamail/shared";
import type { Core, LayoutOptions, NodeSingular } from "cytoscape";
import { GENERATION_LABELS, matchesArabicQuery } from "@shamail/shared";
import { useAppMode } from "../data/context";
import { useHadiths } from "../data/hooks";

type Bundle = { graph: GraphData | null; stale?: boolean };
const dataUrl = `${import.meta.env.BASE_URL}data/graph.json`;
const SEARCH_PAGE_SIZE = 4;
const generationLegend = [
  { label: "النبي ﷺ", color: "#0b6b3a" },
  { label: "الصحابة", color: "#278a55" },
  { label: "التابعون", color: "#4f9d72" },
  { label: "تابعون التابعين", color: "#77ad8e" },
  { label: "المتأخرون", color: "#7b8580" },
  { label: "غير محدد", color: "#aab1ad" },
];

function balanceLayers(instance: Core) {
  const rows: NodeSingular[][] = [];
  const nodes = instance
    .nodes()
    .toArray()
    .sort((a, b) => a.position("y") - b.position("y"));
  if (!nodes.length) return;
  const prophet = instance.getElementById("virtual:prophet");
  const narrators = nodes.filter((node) => node.id() !== "virtual:prophet");
  const centerX = narrators.length
    ? (Math.min(...narrators.map((node) => node.position("x"))) +
        Math.max(...narrators.map((node) => node.position("x")))) / 2
    : prophet.position("x");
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
    if (prophet.nonempty()) {
      prophet.position("x", centerX);
      if (narrators.length) {
        const firstNarratorY = Math.min(...narrators.map((node) => node.position("y")));
        prophet.position("y", Math.min(prophet.position("y"), firstNarratorY - 285));
      }
    }
  });
}

function fitGraph(instance: Core, focusOnMobile = false) {
  instance.resize();
  instance.fit(undefined, 55);
  if (focusOnMobile) {
    const root = instance.getElementById("virtual:prophet");
    if (root.nonempty()) {
      const zoom = Math.min(
        instance.maxZoom(),
        Math.max(instance.zoom(), 0.45),
      );
      instance.zoom(zoom);
      instance.pan({
        x: instance.width() / 2 - root.position("x") * zoom,
        y: 52 - root.position("y") * zoom,
      });
    }
  }
}

function sizeLabelsForZoom(instance: Core, scale: number) {
  const zoom = instance.zoom();
  instance.nodes().not("[kind = 'prophet']").style({
    "font-size": Math.max(14, 11 / zoom) * scale,
    "text-max-width": Math.max(125, 62 / zoom) * scale,
    "text-margin-y": Math.max(9, 8 / zoom) * scale,
  });
  instance.nodes("[kind = 'prophet']").style({
    "font-size": Math.max(20, 18 / zoom) * scale,
    "text-margin-y": -Math.max(9, 8 / zoom) * scale,
  });
}

function highlightHadith(
  instance: Core,
  paths: GraphData["paths"],
  hadithId: string,
) {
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
  const isMobile = useMediaQuery("(max-width:899.95px)");
  const appMode = useAppMode();
  const [params, setParams] = useSearchParams();
  const linkedHadithId = params.get("hadith") ?? "";
  const linkedNarratorId = params.get("narrator") ?? "";
  const [bundle, setBundle] = useState<Bundle | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [narratorPage, setNarratorPage] = useState(1);
  const [hadithPage, setHadithPage] = useState(1);
  const [selectedNarratorId, setSelectedNarratorId] = useState("");
  const metric = "distinctHadithCount";
  const [selectedHadithId, setSelectedHadithId] = useState("");
  const [matnCardOpen, setMatnCardOpen] = useState(true);
  const [graphPercent, setGraphPercent] = useState(50);
  const [mobilePane, setMobilePane] = useState<"graph" | "results">("graph");
  const [selection, setSelection] = useState<GraphNode | null>(null);
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(
    null,
  );
  const host = useRef<HTMLDivElement>(null);
  const splitHost = useRef<HTMLDivElement>(null);
  const dragPercent = useRef(50);
  const cy = useRef<Core | null>(null);
  const labelScale = useRef(1);
  const graph = bundle?.graph;
  const hadithsQuery = useHadiths();
  const hadithMatches = useMemo(() => {
    const query = search.trim();
    if (!query) return [];
    const matches = (hadithsQuery.data ?? []).filter(
      (hadith) =>
        String(hadith.number).includes(query) ||
        matchesArabicQuery(hadith.text, query),
    );
    return [...new Map(matches.map((hadith) => [hadith.id, hadith])).values()];
  }, [search, hadithsQuery.data]);
  const narratorMatches = useMemo(() => {
    const query = search.trim();
    if (!query) return [];
    const matches = (graph?.nodes ?? []).filter(
      (node) => node.narratorId && matchesArabicQuery(node.label, query),
    );
    return [
      ...new Map(matches.map((node) => [node.narratorId, node])).values(),
    ];
  }, [search, graph]);
  const selectedHadith = hadithsQuery.data?.find(
    (hadith) => hadith.id === selectedHadithId,
  );
  useEffect(() => {
    if (linkedHadithId) {
      const hadith = hadithsQuery.data?.find(
        (item) => item.id === linkedHadithId,
      );
      if (hadith) {
        setSearch(String(hadith.number));
        setSelectedHadithId(hadith.id);
        setMatnCardOpen(true);
        setSelectedNarratorId("");
      }
    } else if (linkedNarratorId) {
      const narrator = graph?.nodes.find(
        (node) => node.narratorId === linkedNarratorId,
      );
      if (narrator) {
        setSearch(narrator.label);
        setSelectedNarratorId(narrator.id);
        setSelectedHadithId("");
      }
    }
  }, [linkedHadithId, linkedNarratorId, hadithsQuery.data, graph]);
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
  const paths = useMemo(() => {
    if (!graph) return [];
    return selectedHadithId
      ? graph.paths.filter((p) => p.hadithId === selectedHadithId)
      : selectedNarratorId
        ? graph.paths.filter((p) => p.nodeIds.includes(selectedNarratorId))
        : graph.paths;
  }, [graph, selectedNarratorId, selectedHadithId]);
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
                size:
                  n.type === "prophet"
                    ? 48
                    : Math.min(
                        76,
                        24 +
                          7 *
                            Math.sqrt(
                              graph.nodes.find((node) => node.id === n.id)
                                ?.isnadPathCount ?? 1,
                            ),
                      ),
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
                "background-color": "#7b8580",
                color: "#19382f",
                "font-size": 14,
                "font-family": "Tahoma, Arial, sans-serif",
                "text-wrap": "wrap",
                "text-max-width": "125px",
                "text-valign": "bottom",
                "text-margin-y": 9,
                width: "data(size)",
                height: "data(size)",
              },
            },
            {
              selector: "node[generation = 'companion']",
              style: { "background-color": "#278a55" },
            },
            {
              selector: "node[generation = 'tabii']",
              style: { "background-color": "#4f9d72" },
            },
            {
              selector: "node[generation = 'tabi_al_tabii']",
              style: { "background-color": "#77ad8e" },
            },
            {
              selector: "node[generation = 'later']",
              style: { "background-color": "#7b8580" },
            },
            {
              selector: "node[generation = 'unknown']",
              style: { "background-color": "#aab1ad" },
            },
            {
              selector: "node[kind = 'prophet']",
              style: { "background-color": "#0b6b3a", "text-valign": "top", "text-margin-y": -9, "text-wrap": "none", "text-max-width": "260px", "font-weight": 700 },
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
              "elk.spacing.nodeNode": "180",
              "elk.layered.spacing.nodeNodeBetweenLayers": "185",
              "elk.layered.spacing.edgeNodeBetweenLayers": "60",
            },
          } as LayoutOptions,
        });
        const showSelectedNarrator = () => {
          if (!selectedNarratorId || !host.current) return;
          const node = visible.nodes.find(
            (item) => item.id === selectedNarratorId,
          );
          const element = instance.getElementById(selectedNarratorId);
          if (!node || element.empty()) return;
          const rect = host.current.getBoundingClientRect();
          const position = element.renderedPosition();
          setSelection(node);
          setAnchor({
            left: rect.left + position.x,
            top: rect.top + position.y,
          });
        };
        instance.on("layoutstop", () => {
          balanceLayers(instance);
          fitGraph(instance, isMobile);
          sizeLabelsForZoom(instance, labelScale.current);
          highlightHadith(instance, paths, selectedHadithId);
          showSelectedNarrator();
        });
        instance.on("zoom", () =>
          sizeLabelsForZoom(instance, labelScale.current),
        );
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
          if (active && cy.current === instance) {
            fitGraph(instance, isMobile);
            showSelectedNarrator();
          }
        });
        resizeObserver.observe(host.current);
      })
      .catch((e: Error) => setError(e.message));
    return () => {
      active = false;
      resizeObserver?.disconnect();
      cy.current?.destroy();
      cy.current = null;
    };
  }, [
    graph,
    visible,
    bundle?.stale,
    metric,
    paths,
    selectedHadithId,
    selectedNarratorId,
    isMobile,
  ]);
  useEffect(() => {
    if (
      selectedHadithId &&
      !graph?.paths.some((path) => path.hadithId === selectedHadithId)
    ) {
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
  const label = (id: string) =>
    graph?.nodes.find((n) => n.id === id)?.label ?? id;
  const directTeachers = selection
    ? [
        ...new Set(
          visible.edges
            .filter(
              (edge) =>
                edge.type === "transmission" &&
                edge.target === selection.id &&
                edge.source !== "virtual:prophet",
            )
            .map((edge) => label(edge.source)),
        ),
      ]
    : [];
  const directStudents = selection
    ? [
        ...new Set(
          visible.edges
            .filter(
              (edge) =>
                edge.type === "transmission" && edge.source === selection.id,
            )
            .map((edge) => label(edge.target)),
        ),
      ]
    : [];
  const resetSearch = () => {
    setMobilePane("graph");
    setSearch("");
    setSelectedNarratorId("");
    setSelectedHadithId("");
    setNarratorPage(1);
    setHadithPage(1);
    setSelection(null);
    setAnchor(null);
    setParams({});
  };
  const changeLabelScale = (step: number) => {
    labelScale.current = Math.max(
      0.7,
      Math.min(1.6, Math.round((labelScale.current + step) * 100) / 100),
    );
    if (cy.current) sizeLabelsForZoom(cy.current, labelScale.current);
  };
  const narratorDetails = selection && (
    <Stack spacing={1}>
      <Box sx={{ position: "relative", minHeight: 40, pl: 5 }}>
        <Typography variant="h6" sx={{ textAlign: "right" }}>
          {selection.label}
        </Typography>
        <IconButton
          aria-label="إغلاق التفاصيل"
          sx={{ position: "absolute", insetInlineEnd: 0, top: 0 }}
          onClick={() => {
            setAnchor(null);
            setSelection(null);
          }}
        >
          <CloseIcon />
        </IconButton>
      </Box>
      <Typography dir="rtl">
        <strong>الطبقة</strong>:{" "}
        {GENERATION_LABELS[
          selection.generation as keyof typeof GENERATION_LABELS
        ] ?? "غير محدد"}
      </Typography>
      {selection.narratorId && (
        <>
          <Typography dir="rtl">
            <strong>الأحاديث</strong>: {selection.distinctHadithCount}
          </Typography>
          {directTeachers.length > 0 && (
            <Typography dir="rtl">
              <strong>الشيوخ المباشرون</strong>: {directTeachers.join("، ")}
            </Typography>
          )}
          {directStudents.length > 0 && (
            <Typography dir="rtl">
              <strong>التلاميذ المباشرون</strong>: {directStudents.join("، ")}
            </Typography>
          )}
          <Button
            component={Link}
            to={`/narrators/${selection.narratorId}`}
            startIcon={<PersonOutlineIcon />}
          >
            عرض صفحة الراوي
          </Button>
          <Button
            component={Link}
            to={`/hadiths?narrator=${selection.narratorId}`}
            startIcon={<MenuBookOutlinedIcon />}
          >
            عرض أحاديث الراوي
          </Button>
        </>
      )}
    </Stack>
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
    <Stack spacing={2} dir="rtl">
      <Typography variant="h4">خريطة الأسانيد</Typography>
      {bundle.stale && (
        <Alert severity="warning">
          بيانات الرسم المحلي قديمة أو غير موجودة. شغّل npm run generate:data ثم
          حدّث الصفحة.
        </Alert>
      )}
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{ minWidth: 0 }}
      >
        <TextField
          label="بحث عن راوٍ أو حديث"
          placeholder="اسم الراوي أو رقم الحديث أو جزء من متنه"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setMobilePane(event.target.value.trim() ? "results" : "graph");
            setSelectedHadithId("");
            setSelectedNarratorId("");
            setSelection(null);
            setAnchor(null);
            setNarratorPage(1);
            setHadithPage(1);
          }}
          sx={{ minWidth: 0, flex: 1 }}
          inputProps={{ dir: "rtl" }}
        />
        <Tooltip title="مسح البحث والعودة إلى الخريطة الكاملة">
          <span>
            <IconButton
              onClick={resetSearch}
              disabled={!search && !selectedNarratorId && !selectedHadithId}
              aria-label="مسح البحث والعودة إلى الخريطة الكاملة"
              color="primary"
            >
              <RestartAltIcon />
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
      {search.trim() && (
        <Stack
          direction="row"
          spacing={1}
          sx={{ display: { xs: "flex", md: "none" } }}
        >
          <Button
            fullWidth
            variant={mobilePane === "results" ? "contained" : "outlined"}
            onClick={() => setMobilePane("results")}
          >
            نتائج البحث
          </Button>
          <Button
            fullWidth
            variant={mobilePane === "graph" ? "contained" : "outlined"}
            onClick={() => setMobilePane("graph")}
          >
            الخريطة
          </Button>
        </Stack>
      )}
      {isMobile && mobilePane === "graph" && (
        <>
          {selectedHadith && matnCardOpen && (
            <Paper
              sx={{
                p: 2,
                border: "1px solid #c7d5ca",
                borderRadius: 2,
                boxShadow: 2,
                direction: "rtl",
              }}
            >
              <Box sx={{ position: "relative", minHeight: 36, pl: 5 }}>
                <Typography variant="h6" sx={{ textAlign: "right" }}>
                  متن الحديث {selectedHadith.number}
                </Typography>
                <IconButton
                  size="small"
                  aria-label="إغلاق متن الحديث"
                  onClick={() => setMatnCardOpen(false)}
                  sx={{ position: "absolute", insetInlineEnd: 0, top: 0 }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
              <Typography variant="body2">{selectedHadith.text}</Typography>
            </Paper>
          )}
          {narratorDetails && (
            <Paper
              sx={{
                p: 2,
                border: "1px solid #c7d5ca",
                borderRadius: 2,
                boxShadow: 2,
                direction: "rtl",
              }}
            >
              {narratorDetails}
            </Paper>
          )}
        </>
      )}
      {isMobile && (!search.trim() || mobilePane === "graph") && (
        <Typography variant="caption" color="text.secondary">
          اسحب الخريطة لاستكشاف بقية الأسانيد، أو اضغط زر الملاءمة لعرضها كاملة.
        </Typography>
      )}
      <Box
        ref={splitHost}
        sx={{
          display: "grid",
          "--graph-fr": `${graphPercent}fr`,
          "--results-fr": `${100 - graphPercent}fr`,
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            md: search.trim()
              ? "minmax(0, var(--graph-fr)) 16px minmax(0, var(--results-fr))"
              : "minmax(0, 1fr) 0px minmax(0, 0fr)",
          },
          alignItems: "start",
          transition: "grid-template-columns 240ms ease",
          "@media (prefers-reduced-motion: reduce)": { transition: "none" },
        }}
      >
        <Box
          sx={{
            position: "relative",
            minWidth: 0,
            overflow: "hidden",
            borderRadius: 2,
            display: {
              xs: search.trim() && mobilePane === "results" ? "none" : "block",
              md: "block",
            },
          }}
        >
          <Box
            ref={host}
            aria-label="رسم الأسانيد"
            sx={{
              minWidth: 0,
              height: { xs: "min(68dvh, 600px)", md: "75vh" },
              minHeight: { xs: 360, md: 0 },
              bgcolor: "#faf9f5",
              border: "1px solid #ddd",
              borderRadius: 2,
              cursor: "grab",
              "&:active": { cursor: "grabbing" },
            }}
          />
          {!isMobile && selectedHadith && matnCardOpen && (
            <Paper
              sx={{
                position: "absolute",
                top: 12,
                insetInlineStart: 12,
                width: "min(380px, calc(100% - 24px))",
                maxHeight: "60vh",
                overflowY: "auto",
                p: 2,
                border: "1px solid #c7d5ca",
                borderRadius: 2,
                boxShadow: 5,
                zIndex: 1,
                direction: "rtl",
              }}
            >
              <Box sx={{ position: "relative", minHeight: 36, pl: 5 }}>
                <Typography variant="h6" sx={{ textAlign: "right" }}>
                  متن الحديث {selectedHadith.number}
                </Typography>
                <IconButton
                  size="small"
                  aria-label="إغلاق متن الحديث"
                  onClick={() => setMatnCardOpen(false)}
                  sx={{ position: "absolute", insetInlineEnd: 0, top: 0 }}
                >
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Box>
              <Typography variant="body2">{selectedHadith.text}</Typography>
            </Paper>
          )}
          <Paper
            sx={{
              position: "absolute",
              insetInlineEnd: 12,
              bottom: 12,
              p: 1,
              maxWidth: { xs: "calc(100% - 170px)", sm: 310 },
              display: "flex",
              flexDirection: {
                xs: "row",
                md: search.trim() ? "column" : "row",
              },
              alignItems: "flex-start",
              flexWrap: { xs: "wrap", md: search.trim() ? "nowrap" : "wrap" },
              gap: 0.75,
              border: "1px solid",
              borderColor: "divider",
              boxShadow: 2,
              zIndex: 1,
            }}
          >
            {generationLegend.map((item) => (
              <Box
                key={item.label}
                sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
              >
                <Box
                  aria-hidden="true"
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: "50%",
                    bgcolor: item.color,
                    flexShrink: 0,
                  }}
                />
                <Typography variant="caption">{item.label}</Typography>
              </Box>
            ))}
          </Paper>
          <Paper
            sx={{
              position: "absolute",
              insetInlineStart: 12,
              bottom: 12,
              display: "grid",
              gap: 0.5,
              p: 0.5,
              border: "1px solid",
              borderColor: "divider",
              boxShadow: 2,
            }}
          >
            <Tooltip title="تكبير الخريطة">
              <IconButton
                size="small"
                aria-label="تكبير الخريطة"
                onClick={() => cy.current?.zoom(cy.current.zoom() * 1.25)}
              >
                <ZoomInIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="تصغير الخريطة">
              <IconButton
                size="small"
                aria-label="تصغير الخريطة"
                onClick={() => cy.current?.zoom(cy.current.zoom() / 1.25)}
              >
                <ZoomOutIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="ملاءمة الخريطة داخل المساحة">
              <IconButton
                size="small"
                aria-label="ملاءمة الخريطة"
                onClick={() => cy.current && fitGraph(cy.current)}
              >
                <CenterFocusStrongIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="تكبير خط أسماء الرواة">
              <IconButton
                size="small"
                aria-label="تكبير خط أسماء الرواة"
                onClick={() => changeLabelScale(0.15)}
              >
                <TextIncreaseIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="تصغير خط أسماء الرواة">
              <IconButton
                size="small"
                aria-label="تصغير خط أسماء الرواة"
                onClick={() => changeLabelScale(-0.15)}
              >
                <TextDecreaseIcon />
              </IconButton>
            </Tooltip>
          </Paper>
        </Box>
        <Box
          role="separator"
          aria-label="تغيير عرض الخريطة والنتائج"
          aria-orientation="vertical"
          aria-valuemin={25}
          aria-valuemax={75}
          aria-valuenow={graphPercent}
          tabIndex={search.trim() ? 0 : -1}
          onKeyDown={(event) => {
            if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
            event.preventDefault();
            const next = Math.max(
              25,
              Math.min(
                75,
                graphPercent + (event.key === "ArrowLeft" ? 10 : -10),
              ),
            );
            splitHost.current?.style.setProperty("--graph-fr", `${next}fr`);
            splitHost.current?.style.setProperty(
              "--results-fr",
              `${100 - next}fr`,
            );
            setGraphPercent(next);
          }}
          onPointerDown={(event) => {
            if (event.button !== 0) return;
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            dragPercent.current = graphPercent;
            if (splitHost.current) splitHost.current.style.transition = "none";
          }}
          onPointerMove={(event) => {
            if (
              !event.currentTarget.hasPointerCapture(event.pointerId) ||
              !splitHost.current
            )
              return;
            const rect = splitHost.current.getBoundingClientRect();
            const percent =
              ((rect.right - event.clientX - 8) / (rect.width - 16)) * 100;
            dragPercent.current = Math.max(
              25,
              Math.min(75, Math.round(percent)),
            );
            splitHost.current.style.setProperty(
              "--graph-fr",
              `${dragPercent.current}fr`,
            );
            splitHost.current.style.setProperty(
              "--results-fr",
              `${100 - dragPercent.current}fr`,
            );
            event.currentTarget.setAttribute(
              "aria-valuenow",
              String(dragPercent.current),
            );
          }}
          onPointerUp={(event) => {
            if (event.currentTarget.hasPointerCapture(event.pointerId))
              event.currentTarget.releasePointerCapture(event.pointerId);
            setGraphPercent(dragPercent.current);
            if (splitHost.current)
              splitHost.current.style.removeProperty("transition");
          }}
          onPointerCancel={() => {
            if (splitHost.current)
              splitHost.current.style.removeProperty("transition");
          }}
          onLostPointerCapture={() => {
            if (splitHost.current)
              splitHost.current.style.removeProperty("transition");
          }}
          title="اسحب الخط يمينًا أو شمالًا لتغيير المساحة"
          sx={{
            display: { xs: "none", md: "block" },
            visibility: search.trim() ? "visible" : "hidden",
            pointerEvents: search.trim() ? "auto" : "none",
            position: "relative",
            height: "75vh",
            cursor: "col-resize",
            touchAction: "none",
            userSelect: "none",
            "&::before": {
              content: '""',
              position: "absolute",
              top: 0,
              bottom: 0,
              left: "calc(50% - 1px)",
              width: 2,
              borderRadius: 1,
              bgcolor: "divider",
              transition: "background-color 150ms ease, width 150ms ease",
            },
            "&:hover::before, &:focus-visible::before": {
              width: 4,
              bgcolor: "primary.main",
            },
          }}
        />
        <Stack
          dir="rtl"
          spacing={1.5}
          aria-hidden={!search.trim()}
          sx={{
            minWidth: 0,
            display: {
              xs: !search.trim() || mobilePane === "graph" ? "none" : "flex",
              md: "flex",
            },
            maxHeight: search.trim() ? { md: "75vh" } : 0,
            opacity: search.trim() ? 1 : 0,
            transform: search.trim() ? "translateX(0)" : "translateX(-12px)",
            overflow: "hidden",
            pointerEvents: search.trim() ? "auto" : "none",
            visibility: search.trim() ? "visible" : "hidden",
            transition:
              "opacity 220ms ease, transform 220ms ease, max-height 240ms ease, visibility 0s linear 240ms",
            "@media (prefers-reduced-motion: reduce)": { transition: "none" },
          }}
        >
          <Paper
            component="section"
            aria-label="نتائج الرواة"
            sx={{
              p: 2,
              border: "1px solid",
              borderColor: "divider",
              maxHeight: { md: "36vh" },
              overflowY: "auto",
            }}
          >
            <Typography variant="h6">
              الرواة ({narratorMatches.length})
            </Typography>
            {!narratorMatches.length && (
              <Typography color="text.secondary">
                لا يوجد رواة مطابقون.
              </Typography>
            )}
            {narratorMatches
              .slice(
                (narratorPage - 1) * SEARCH_PAGE_SIZE,
                narratorPage * SEARCH_PAGE_SIZE,
              )
              .map((node) => (
                <Stack
                  key={node.narratorId}
                  direction="row"
                  alignItems="center"
                  spacing={0.5}
                  sx={{
                    py: 0.75,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography fontWeight={600} sx={{ flex: 1, minWidth: 0 }}>
                    {node.label}
                  </Typography>
                  <Tooltip
                    title={
                      selectedNarratorId === node.id
                        ? "الراوي معروض على الخريطة"
                        : "عرض أسانيد الراوي على الخريطة"
                    }
                  >
                    <IconButton
                      size="small"
                      color={
                        selectedNarratorId === node.id ? "secondary" : "primary"
                      }
                      aria-label={`عرض أسانيد ${node.label} على الخريطة`}
                      aria-pressed={selectedNarratorId === node.id}
                      onClick={() => {
                        setSelection(null);
                        setAnchor(null);
                        setSelectedNarratorId(node.id);
                        setSelectedHadithId("");
                        setMobilePane("graph");
                      }}
                    >
                      <AccountTreeOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="فتح صفحة الراوي في تبويب جديد">
                    <IconButton
                      component={Link}
                      to={`/narrators/${node.narratorId}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="small"
                      aria-label={`فتح صفحة الراوي ${node.label}`}
                      color="primary"
                    >
                      <OpenInNewOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              ))}
            {narratorMatches.length > SEARCH_PAGE_SIZE && (
              <Pagination
                page={narratorPage}
                count={Math.ceil(narratorMatches.length / SEARCH_PAGE_SIZE)}
                onChange={(_, page) => setNarratorPage(page)}
                sx={{ mt: 1 }}
              />
            )}
          </Paper>
          <Paper
            component="section"
            aria-label="نتائج الأحاديث"
            sx={{
              p: 2,
              border: "1px solid",
              borderColor: "divider",
              maxHeight: { md: "37vh" },
              overflowY: "auto",
            }}
          >
            <Typography variant="h6">
              الأحاديث ({hadithMatches.length})
            </Typography>
            {hadithsQuery.loading && (
              <Typography>جار تحميل الأحاديث…</Typography>
            )}
            {Boolean(hadithsQuery.error) && (
              <Alert severity="error">تعذر تحميل الأحاديث.</Alert>
            )}
            {!hadithsQuery.loading &&
              !hadithsQuery.error &&
              !hadithMatches.length && (
                <Typography color="text.secondary">
                  لا توجد أحاديث مطابقة.
                </Typography>
              )}
            {hadithMatches
              .slice(
                (hadithPage - 1) * SEARCH_PAGE_SIZE,
                hadithPage * SEARCH_PAGE_SIZE,
              )
              .map((hadith) => (
                <Stack
                  key={hadith.id}
                  direction="row"
                  alignItems="center"
                  spacing={0.5}
                  sx={{
                    py: 0.75,
                    borderBottom: "1px solid",
                    borderColor: "divider",
                  }}
                >
                  <Typography fontWeight={600} sx={{ flex: 1, minWidth: 0 }}>
                    حديث {hadith.number} — {hadith.text.slice(0, 90)}
                    {hadith.text.length > 90 ? "…" : ""}
                  </Typography>
                  <Tooltip
                    title={
                      selectedHadithId === hadith.id
                        ? "الحديث معروض على الخريطة"
                        : "عرض أسانيد الحديث على الخريطة"
                    }
                  >
                    <IconButton
                      size="small"
                      color={
                        selectedHadithId === hadith.id ? "secondary" : "primary"
                      }
                      aria-label={`عرض أسانيد الحديث ${hadith.number} على الخريطة`}
                      aria-pressed={selectedHadithId === hadith.id}
                      onClick={() => {
                        setSelection(null);
                        setAnchor(null);
                        setSelectedHadithId(hadith.id);
                        setMatnCardOpen(true);
                        setSelectedNarratorId("");
                        setMobilePane("graph");
                      }}
                    >
                      <AccountTreeOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="فتح صفحة الحديث في تبويب جديد">
                    <IconButton
                      component={Link}
                      to={`/hadiths/${hadith.id}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      size="small"
                      aria-label={`فتح صفحة الحديث ${hadith.number}`}
                      color="primary"
                    >
                      <OpenInNewOutlinedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>
                </Stack>
              ))}
            {hadithMatches.length > SEARCH_PAGE_SIZE && (
              <Pagination
                page={hadithPage}
                count={Math.ceil(hadithMatches.length / SEARCH_PAGE_SIZE)}
                onChange={(_, page) => setHadithPage(page)}
                sx={{ mt: 1 }}
              />
            )}
          </Paper>
        </Stack>
      </Box>
      {!paths.length && (
        <Alert severity="info">لا توجد أسانيد مسجلة في هذا العرض.</Alert>
      )}
      <Popover
        open={!isMobile && Boolean(selection && anchor)}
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
        {narratorDetails}
      </Popover>
    </Stack>
  );
}
