import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from "@mui/material";
import { Link } from "react-router-dom";
import {
  matchesArabicQuery,
  type GraphData,
  type NarratorAnalytic,
} from "@shamail/shared";
import { useAppMode } from "../data/context";

export function NarratorAnalyticsPage() {
  const mode = useAppMode();
  const [rows, setRows] = useState<NarratorAnalytic[]>([]);
  const [graph, setGraph] = useState<GraphData | null>(null);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"distinctHadithCount" | "isnadPathCount">(
    "distinctHadithCount",
  );
  const [page, setPage] = useState(0);
  useEffect(() => {
    if (mode === "admin")
      fetch("/api/graph")
        .then((r) => r.json())
        .then((data) => {
          setRows(data.narrators);
          setGraph(data.graph);
          setStale(data.stale);
        })
        .catch((e: Error) => setError(e.message));
    else
      Promise.all([
        fetch(`${import.meta.env.BASE_URL}data/narrator-statistics.json`).then(
          (r) => r.json(),
        ),
        fetch(`${import.meta.env.BASE_URL}data/graph.json`).then((r) =>
          r.json(),
        ),
      ])
        .then(([analytics, data]) => {
          setRows(analytics);
          setGraph(data);
        })
        .catch((e: Error) => setError(e.message));
  }, [mode]);
  const label = (id: string) =>
    graph?.nodes.find((n) => n.id === id)?.label ?? id;
  const filtered = useMemo(
    () =>
      rows
        .filter((r) =>
          matchesArabicQuery(
            graph?.nodes.find((n) => n.id === r.narratorId)?.label ??
              r.narratorId,
            query,
          ),
        )
        .sort(
          (a, b) =>
            b[sort] - a[sort] || a.narratorId.localeCompare(b.narratorId),
        ),
    [rows, graph, query, sort],
  );
  const csv = () => {
    const lines = [
      "narratorId,name,distinctHadithCount,isnadPathCount,occurrenceCount,teacherCount,studentCount,chapterCount",
      ...filtered.map((r) =>
        [
          r.narratorId,
          label(r.narratorId),
          r.distinctHadithCount,
          r.isnadPathCount,
          r.occurrenceCount,
          r.teacherIds.length,
          r.studentIds.length,
          r.chapterIds.length,
        ]
          .map((v) => `"${String(v).replaceAll('"', '""')}"`)
          .join(","),
      ),
    ];
    const url = URL.createObjectURL(
      new Blob(["\uFEFF", lines.join("\n")], {
        type: "text/csv;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "narrator-analytics.csv";
    link.click();
    URL.revokeObjectURL(url);
  };
  if (stale)
    return (
      <Alert severity="warning">
        الإحصاءات المحلية قديمة. شغّل npm run generate:data.
      </Alert>
    );
  return (
    <Stack spacing={2}>
      <Typography variant="h4">إحصائيات الرواة</Typography>
      {error && <Alert severity="error">{error}</Alert>}
      {stale && (
        <Alert severity="warning">
          الإحصاءات المحلية قديمة. شغّل npm run generate:data.
        </Alert>
      )}
      <Typography>الرواة الممثلون في الأسانيد: {rows.length}</Typography>
      <Stack direction="row" spacing={2}>
        <TextField
          label="بحث عن راوٍ"
          size="small"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(0);
          }}
        />
        <Button
          onClick={() =>
            setSort(
              sort === "distinctHadithCount"
                ? "isnadPathCount"
                : "distinctHadithCount",
            )
          }
        >
          الترتيب: {sort === "distinctHadithCount" ? "الأحاديث" : "الطرق"}
        </Button>
        <Button onClick={csv}>تصدير CSV</Button>
      </Stack>
      <Paper sx={{ overflowX: "auto" }}>
        <Table>
          <TableHead>
            <TableRow>
              {[
                "الراوي",
                "الأحاديث",
                "الطرق",
                "الورود",
                "الشيوخ",
                "التلاميذ",
                "الأبواب",
                "الخريطة",
              ].map((x) => (
                <TableCell key={x}>{x}</TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {filtered.slice(page * 25, page * 25 + 25).map((r) => (
              <TableRow key={r.narratorId}>
                <TableCell>
                  <Link to={`/narrators/${r.narratorId}`}>
                    {label(r.narratorId)}
                  </Link>
                </TableCell>
                <TableCell>{r.distinctHadithCount}</TableCell>
                <TableCell>{r.isnadPathCount}</TableCell>
                <TableCell>{r.occurrenceCount}</TableCell>
                <TableCell>{r.teacherIds.length}</TableCell>
                <TableCell>{r.studentIds.length}</TableCell>
                <TableCell>{r.chapterIds.length}</TableCell>
                <TableCell>
                  <Link to={`/graph?narrator=${r.narratorId}`}>عرض</Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
      <Stack direction="row" spacing={1}>
        <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
          السابق
        </Button>
        <Typography>
          {page + 1} / {Math.max(1, Math.ceil(filtered.length / 25))}
        </Typography>
        <Button
          disabled={(page + 1) * 25 >= filtered.length}
          onClick={() => setPage(page + 1)}
        >
          التالي
        </Button>
      </Stack>
      <Typography color="text.secondary">
        هذه أعداد داخل البيانات المسجلة فقط؛ كثرة الرواية لا تثبت توثيق الراوي
        أو صحة الحديث.
      </Typography>
    </Stack>
  );
}
