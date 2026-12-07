import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  InputAdornment,
  Link,
  MenuItem,
  FormControlLabel,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
// import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import type { DuplicateGroup, Narrator, Generation, NarratorAnalytic } from "@shamail/shared";
import {
  GENERATIONS,
  GENERATION_LABELS,
  matchesArabicQuery,
} from "@shamail/shared";
import { useDuplicateNarrators, useHadiths, useNarrators } from "../data/hooks";
import { useAppMode, useWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { PageHeader } from "../components/PageHeader";
import { LoadingState } from "../components/LoadingState";
import { ErrorAlert } from "../components/ErrorAlert";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Notification } from "../components/Notification";
import { GenerationChip } from "../components/Chips";
import { formatYear } from "../utils/format";

export function NarratorsPage() {
  useDocumentTitle("الرواة");
  const navigate = useNavigate();
  const mode = useAppMode();
  const writes = useWrites();
  const canManage = writes !== null;
  const narratorsQuery = useNarrators();
  const duplicatesQuery = useDuplicateNarrators();
  const hadithsQuery = useHadiths();

  const [search, setSearch] = useState("");
  const [generation, setGeneration] = useState<Generation | "">("");
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [deleteTarget, setDeleteTarget] = useState<Narrator | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [duplicatesOpen, setDuplicatesOpen] = useState(false);
  const [notification, setNotification] = useState("");
  const [analytics, setAnalytics] = useState<NarratorAnalytic[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(true);
  const [analyticsError, setAnalyticsError] = useState(false);
  const [sort, setSort] = useState<"name" | "distinctHadithCount" | "isnadPathCount">("name");
  const [showMore, setShowMore] = useState(false);

  useEffect(() => {
    let active = true;
    const url = mode === "admin" ? "/api/graph" : `${import.meta.env.BASE_URL}data/narrator-statistics.json`;
    fetch(url)
      .then((response) => { if (!response.ok) throw new Error("تعذر تحميل الإحصاءات"); return response.json(); })
      .then((data: NarratorAnalytic[] | { narrators: NarratorAnalytic[] }) => {
        if (active) setAnalytics(Array.isArray(data) ? data : data.narrators);
      })
      .catch(() => { if (active) setAnalyticsError(true); })
      .finally(() => { if (active) setAnalyticsLoading(false); });
    return () => { active = false; };
  }, [mode]);
  const analyticsById = useMemo(() => new Map(analytics.map((row) => [row.narratorId, row])), [analytics]);

  const hadithUsage = useMemo(() => {
    const usage = new Map<string, Set<string>>();
    (hadithsQuery.data ?? []).forEach((hadith) => {
      hadith.isnads.forEach((isnad) => {
        new Set(isnad.narrators).forEach((id) => {
          const set = usage.get(id) ?? new Set<string>();
          set.add(hadith.id);
          usage.set(id, set);
        });
      });
    });
    return usage;
  }, [hadithsQuery.data]);

  const duplicateIds = useMemo(() => {
    const ids = new Set<string>();
    (duplicatesQuery.data?.groups ?? []).forEach((group) => {
      group.narrators.forEach((narrator) => ids.add(narrator.id));
    });
    return ids;
  }, [duplicatesQuery.data]);

  const filtered = useMemo(() => {
    return (narratorsQuery.data ?? [])
      .filter((narrator) => {
        if (generation && narrator.generation !== generation) return false;
        if (!search.trim()) return true;
        return (
          matchesArabicQuery(narrator.name, search) ||
          matchesArabicQuery(narrator.fullName, search) ||
          narrator.aliases.some((alias) => matchesArabicQuery(alias, search))
        );
      })
      .sort((a, b) => sort === "name"
        ? a.name.localeCompare(b.name, "ar")
        : (analyticsById.get(b.id)?.[sort] ?? 0) - (analyticsById.get(a.id)?.[sort] ?? 0) || a.name.localeCompare(b.name, "ar"));
  }, [narratorsQuery.data, generation, search, sort, analyticsById]);

  /* const exportCsv = () => {
    const lines = ["id,name,generation,distinctHadithCount,isnadPathCount,occurrenceCount,teacherCount,studentCount,chapterCount",
      ...filtered.map((narrator) => {
        const row = analyticsById.get(narrator.id);
        return [narrator.id, narrator.name, narrator.generation ?? "", row?.distinctHadithCount ?? 0, row?.isnadPathCount ?? 0, row?.occurrenceCount ?? 0, row?.teacherIds.length ?? 0, row?.studentIds.length ?? 0, row?.chapterIds.length ?? 0]
          .map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",");
      })];
    const url = URL.createObjectURL(new Blob(["\uFEFF", lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "narrators.csv";
    link.click();
    URL.revokeObjectURL(url);
  }; */

  const paged = filtered.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage,
  );

  const refreshAll = () => {
    narratorsQuery.reload();
    duplicatesQuery.reload();
    hadithsQuery.reload();
  };

  const handleDelete = async () => {
    if (!deleteTarget || !writes) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await writes.deleteNarrator(deleteTarget.id);
      setNotification(`تم حذف الراوي «${deleteTarget.name}».`);
      setDeleteTarget(null);
      setPage(0);
      refreshAll();
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeleting(false);
    }
  };

  if (narratorsQuery.loading && !narratorsQuery.data) {
    return <LoadingState label="جارٍ تحميل الرواة…" />;
  }

  return (
    <>
      <PageHeader
        title="الرواة"
        subtitle={
          mode === "public"
            ? "استعراض رواة الأسانيد المنشورة وأسمائهم وطبقاتهم."
            : "إدارة الهويات الفريدة للرواة. يمكن تشابه الأسماء؛ لا يدمج التطبيق الهويات تلقائيًا."
        }
        actions={
          <>
            {(duplicatesQuery.data?.groups.length ?? 0) > 0 ? (
              <Button
                variant="outlined"
                color="warning"
                startIcon={<WarningAmberOutlinedIcon />}
                onClick={() => setDuplicatesOpen(true)}
              >
                تنبيهات التشابه ({duplicatesQuery.data?.groups.length})
              </Button>
            ) : null}
            {canManage ? (
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => navigate("/narrators/new")}
              >
                إضافة راوٍ
              </Button>
            ) : null}
          </>
        }
      />

      {narratorsQuery.error ? (
        <ErrorAlert
          error={narratorsQuery.error}
          onRetry={narratorsQuery.reload}
        />
      ) : null}
      {analyticsError && <Alert severity="warning" sx={{ mb: 2 }}>تعذر تحميل إحصاءات الرواة؛ يمكن متابعة تصفح القائمة.</Alert>}
      <Typography sx={{ mb: 1 }}>الرواة الممثلون في الأسانيد: {analyticsLoading ? "جار التحميل…" : analyticsError ? "غير متاح" : analytics.length}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        الأعداد تخص الأسانيد المسجلة فقط، ولا تدل كثرة الرواية على توثيق الراوي أو صحة الحديث.
      </Typography>

      <Paper sx={{ p: 2, mb: 2.5 }}>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
          <TextField
            fullWidth
            placeholder="ابحث بالاسم أو الاسم الكامل أو الكنية…"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(0);
            }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon fontSize="small" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            label="الطبقة"
            value={generation}
            onChange={(event) => {
              setGeneration(event.target.value as Generation | "");
              setPage(0);
            }}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">كل الطبقات</MenuItem>
            {GENERATIONS.map((item) => (
              <MenuItem key={item} value={item}>
                {GENERATION_LABELS[item]}
              </MenuItem>
            ))}
          </TextField>
        </Stack>
        <Stack direction={{ xs: "column", sm: "row" }} spacing={1} alignItems={{ sm: "center" }} sx={{ mt: 1.5 }}>
          <TextField select size="small" label="الترتيب" value={sort} onChange={(event) => { setSort(event.target.value as typeof sort); setPage(0); }} sx={{ minWidth: 180 }}>
            <MenuItem value="name">الاسم</MenuItem>
            <MenuItem value="distinctHadithCount">عدد الأحاديث</MenuItem>
            <MenuItem value="isnadPathCount">عدد الطرق</MenuItem>
          </TextField>
          <FormControlLabel control={<Checkbox checked={showMore} onChange={(event) => setShowMore(event.target.checked)} />} label="إظهار إحصاءات إضافية" />
          {/* <Button startIcon={<DownloadOutlinedIcon />} onClick={exportCsv} disabled={!filtered.length || analyticsLoading || analyticsError}>تصدير CSV</Button> */}
        </Stack>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 1 }}
        >
          البحث يتجاهل التشكيل والتطويل وفروق الألف. النص المخزن لا يتغير.
        </Typography>
      </Paper>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<PeopleOutlineIcon />}
          title={
            narratorsQuery.data?.length
              ? "لا توجد نتائج مطابقة"
              : "لم يُضف أي راوٍ بعد"
          }
          description={
            narratorsQuery.data?.length
              ? "جرّب تغيير عبارة البحث أو تصفية الطبقة."
              : canManage
                ? "ابدأ بإضافة راوٍ أو أنشئ الرواة مباشرة أثناء بناء الإسناد."
                : "لا يوجد رواة في البيانات المنشورة حاليًا."
          }
          actionLabel={
            canManage && !narratorsQuery.data?.length ? "إضافة راوٍ" : undefined
          }
          onAction={() => navigate("/narrators/new")}
        />
      ) : (
        <Paper sx={{ overflow: "hidden" }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>الاسم</TableCell>
                  <TableCell>الاسم الكامل</TableCell>
                  <TableCell>الطبقة</TableCell>
                  <TableCell>الأحاديث المرتبطة</TableCell>
                  <TableCell>الطرق</TableCell>
                  {showMore && <><TableCell>الوفاة</TableCell><TableCell>الورود</TableCell><TableCell>الشيوخ</TableCell><TableCell>التلاميذ</TableCell><TableCell>الأبواب</TableCell></>}
                  <TableCell>الخريطة</TableCell>
                  {canManage ? (
                    <TableCell align="left">إجراءات</TableCell>
                  ) : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {paged.map((narrator) => {
                  const usage = hadithUsage.get(narrator.id)?.size ?? 0;
                  const stats = analyticsById.get(narrator.id);
                  const possiblyDuplicate = duplicateIds.has(narrator.id);
                  return (
                    <TableRow
                      key={narrator.id}
                      hover
                      onClick={(event) => {
                        if ((event.target as Element).closest("a, button")) return;
                        navigate(`/narrators/${narrator.id}`);
                      }}
                      sx={{
                        cursor: "pointer",
                        bgcolor: possiblyDuplicate
                          ? "rgba(178, 106, 27, 0.035)"
                          : undefined,
                        "&:hover": { bgcolor: "action.hover" },
                      }}
                    >
                      <TableCell>
                        <Stack
                          direction="row"
                          spacing={1}
                          alignItems="center"
                          flexWrap="wrap"
                          useFlexGap
                        >
                          <Link
                            component={RouterLink}
                            to={`/narrators/${narrator.id}`}
                            underline="hover"
                            color="text.primary"
                            sx={{ fontWeight: 600 }}
                          >
                            {narrator.name}
                          </Link>
                          {possiblyDuplicate ? (
                            <Tooltip title="تشابه محتمل مع راوٍ آخر — يحتاج مراجعة يدوية">
                              <WarningAmberOutlinedIcon
                                color="warning"
                                sx={{ fontSize: 18 }}
                              />
                            </Tooltip>
                          ) : null}
                        </Stack>
                        {narrator.aliases.length > 0 ? (
                          <Typography variant="caption" color="text.secondary">
                            {narrator.aliases.join("، ")}
                          </Typography>
                        ) : null}
                      </TableCell>
                      <TableCell>{narrator.fullName ? <Link component={RouterLink} to={`/narrators/${narrator.id}`} underline="hover" color="text.primary">{narrator.fullName}</Link> : "—"}</TableCell>
                      <TableCell>
                        <GenerationChip generation={narrator.generation} />
                      </TableCell>
                      <TableCell>
                        {usage > 0 ? (
                          <Chip
                            label={`${usage} حديث`}
                            size="small"
                            variant="outlined"
                          />
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            غير مستخدم
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell>{stats?.isnadPathCount ?? 0}</TableCell>
                      {showMore && <><TableCell>{formatYear(narrator.deathYear)}</TableCell><TableCell>{stats?.occurrenceCount ?? 0}</TableCell><TableCell>{stats?.teacherIds.length ?? 0}</TableCell><TableCell>{stats?.studentIds.length ?? 0}</TableCell><TableCell>{stats?.chapterIds.length ?? 0}</TableCell></>}
                      <TableCell><Tooltip title="عرض أسانيد الراوي على الخريطة"><IconButton component={RouterLink} to={`/graph?narrator=${narrator.id}`} size="small" aria-label={`عرض أسانيد ${narrator.name} على الخريطة`}><AccountTreeOutlinedIcon fontSize="small" /></IconButton></Tooltip></TableCell>
                      {canManage ? (
                        <TableCell align="left">
                          <Tooltip title="عرض التفاصيل">
                            <IconButton
                              size="small"
                              onClick={() =>
                                navigate(`/narrators/${narrator.id}`)
                              }
                              aria-label="عرض التفاصيل"
                            >
                              <VisibilityOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="تعديل">
                            <IconButton
                              size="small"
                              onClick={() =>
                                navigate(`/narrators/${narrator.id}/edit`)
                              }
                              aria-label="تعديل"
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip
                            title={
                              usage > 0
                                ? "لا يمكن الحذف لأنه مرتبط بإسناد قائم"
                                : "حذف"
                            }
                          >
                            <span>
                              <IconButton
                                size="small"
                                color="error"
                                disabled={usage > 0}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(narrator);
                                }}
                                aria-label="حذف"
                              >
                                <DeleteOutlineIcon fontSize="small" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={filtered.length}
            page={page}
            onPageChange={(_event, nextPage) => setPage(nextPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(event) => {
              setRowsPerPage(Number(event.target.value));
              setPage(0);
            }}
            rowsPerPageOptions={[10, 25, 50, 100]}
            labelRowsPerPage="عدد الصفوف:"
            labelDisplayedRows={({ from, to, count }) =>
              `${from}–${to} من ${count !== -1 ? count : `أكثر من ${to}`}`
            }
            getItemAriaLabel={(type) =>
              type === "next"
                ? "الصفحة التالية"
                : type === "previous"
                  ? "الصفحة السابقة"
                  : ""
            }
          />
        </Paper>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف الراوي"
        description={
          deleteTarget
            ? `سيتم حذف «${deleteTarget.name}» نهائيًا من ملف الرواة. لا يمكن التراجع إلا من نسخة احتياطية.`
            : undefined
        }
        confirmLabel="حذف نهائي"
        confirmColor="error"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => {
          setDeleteTarget(null);
          setDeleteError(null);
        }}
      >
        {deleteError ? (
          <ErrorAlert error={deleteError} title="تعذر الحذف" />
        ) : null}
      </ConfirmDialog>

      <Dialog
        open={duplicatesOpen}
        onClose={() => setDuplicatesOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>تنبيهات التشابه المحتمل</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2 }}>
            هذه تنبيهات آلية للمراجعة فقط. قد تكون الأسماء المتشابهة لروايات
            مختلفة، ولا يقوم التطبيق بدمج الهويات أو تعديلها تلقائيًا.
          </Alert>
          <Stack spacing={2}>
            {(duplicatesQuery.data?.groups ?? []).map((group) => (
              <DuplicateGroupCard key={group.key} group={group} />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDuplicatesOpen(false)}>إغلاق</Button>
        </DialogActions>
      </Dialog>

      <Notification
        open={Boolean(notification)}
        message={notification}
        onClose={() => setNotification("")}
      />
    </>
  );
}

function DuplicateGroupCard({ group }: { group: DuplicateGroup }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack
        direction="row"
        spacing={1}
        alignItems="center"
        sx={{ mb: 1 }}
        flexWrap="wrap"
        useFlexGap
      >
        <Typography variant="subtitle2">أسباب التنبيه:</Typography>
        {group.reasons.map((reason) => (
          <Chip
            key={reason}
            label={reason}
            size="small"
            color="warning"
            variant="outlined"
          />
        ))}
      </Stack>
      <Divider sx={{ mb: 1.5 }} />
      <Stack spacing={1}>
        {group.narrators.map((narrator) => (
          <Box
            key={narrator.id}
            sx={{
              display: "flex",
              gap: 1,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <Link
              component={RouterLink}
              to={`/narrators/${narrator.id}`}
              underline="hover"
              sx={{ fontWeight: 600 }}
            >
              {narrator.name}
            </Link>
            <Typography variant="body2" color="text.secondary">
              {narrator.fullName || "دون اسم كامل"}
            </Typography>
            <GenerationChip generation={narrator.generation} />
            {narrator.deathYear !== null ? (
              <Chip
                label={`الوفاة: ${formatYear(narrator.deathYear)}`}
                size="small"
                variant="outlined"
              />
            ) : null}
          </Box>
        ))}
      </Stack>
      {group.reasons.some((reason) => reason.includes("تشابه")) ? (
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 1.5 }}
        >
          راجع النسب والطبقة والوفاة وسائر المصادر قبل أي دمج يدوي.
        </Typography>
      ) : null}
    </Paper>
  );
}
