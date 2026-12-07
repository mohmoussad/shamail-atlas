import { useEffect, useMemo, useState } from "react";
import {
  Link as RouterLink,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  IconButton,
  InputAdornment,
  Link,
  MenuItem,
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
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import type { Hadith, HadithStatus } from "@shamail/shared";
import { matchesArabicQuery } from "@shamail/shared";
import { useChapters, useHadiths, useNarrators } from "../data/hooks";
import { useAppMode, useWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { PageHeader } from "../components/PageHeader";
import { LoadingState } from "../components/LoadingState";
import { ErrorAlert } from "../components/ErrorAlert";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Notification } from "../components/Notification";
import { chainLabel, narratorMap, truncateText } from "../utils/format";

export function HadithsPage() {
  useDocumentTitle("الأحاديث");
  const navigate = useNavigate();
  const mode = useAppMode();
  const writes = useWrites();
  const canManage = writes !== null;
  const [searchParams, setSearchParams] = useSearchParams();
  const hadithsQuery = useHadiths();
  const chaptersQuery = useChapters();
  const narratorsQuery = useNarrators();

  const [search, setSearch] = useState(searchParams.get("q") ?? "");
  const [chapterId, setChapterId] = useState(
    searchParams.get("chapterId") ?? "",
  );
  const [status, setStatus] = useState<HadithStatus | "">(
    (searchParams.get("status") as HadithStatus | null) ?? "",
  );
  const [narratorId, setNarratorId] = useState(
    searchParams.get("narratorId") ?? "",
  );
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(25);
  const [deleteTarget, setDeleteTarget] = useState<Hadith | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [notification, setNotification] = useState("");

  useEffect(() => {
    const nextChapter = searchParams.get("chapterId");
    if (nextChapter !== null && nextChapter !== chapterId) {
      setChapterId(nextChapter);
      setPage(0);
    }
    // Only react to the URL filter, not to local select changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const chapters = useMemo(
    () => [...(chaptersQuery.data ?? [])].sort((a, b) => a.number - b.number),
    [chaptersQuery.data],
  );
  const chapterById = useMemo(
    () => new Map(chapters.map((chapter) => [chapter.id, chapter])),
    [chapters],
  );
  const narrators = useMemo(
    () => narratorsQuery.data ?? [],
    [narratorsQuery.data],
  );
  const narratorById = useMemo(() => narratorMap(narrators), [narrators]);
  const selectedNarrator =
    narrators.find((narrator) => narrator.id === narratorId) ?? null;

  const filtered = useMemo(() => {
    return (hadithsQuery.data ?? []).filter((hadith) => {
      if (chapterId && hadith.chapterId !== chapterId) return false;
      if (status && hadith.status !== status) return false;
      if (
        narratorId &&
        !hadith.isnads.some((isnad) => isnad.narrators.includes(narratorId))
      ) {
        return false;
      }
      if (!search.trim()) return true;
      return (
        String(hadith.number).includes(search.trim()) ||
        matchesArabicQuery(hadith.text, search) ||
        matchesArabicQuery(hadith.originalIsnadText, search) ||
        matchesArabicQuery(hadith.notes, search)
      );
    });
  }, [hadithsQuery.data, chapterId, status, narratorId, search]);

  const paged = filtered.slice(
    page * rowsPerPage,
    page * rowsPerPage + rowsPerPage,
  );

  const clearFilters = () => {
    setSearch("");
    setChapterId("");
    setStatus("");
    setNarratorId("");
    setPage(0);
    setSearchParams({});
  };

  const handleDelete = async () => {
    if (!deleteTarget || !writes) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await writes.deleteHadith(deleteTarget.id);
      setNotification(`تم حذف الحديث رقم ${deleteTarget.number}.`);
      setDeleteTarget(null);
      hadithsQuery.reload();
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeleting(false);
    }
  };

  if (hadithsQuery.loading && !hadithsQuery.data) {
    return <LoadingState label="جارٍ تحميل الأحاديث…" />;
  }

  return (
    <>
      <PageHeader
        title="الأحاديث والأسانيد"
        subtitle={
          mode === "public"
            ? "تصفح نصوص الأحاديث المنشورة وطرق أسانيدها بالترتيب المحفوظ."
            : "جمع نصوص الأحاديث وطرق أسانيدها، مع حفظ ترتيب الرواة كما أُدخل."
        }
        actions={
          canManage ? (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => navigate("/hadiths/new")}
            >
              إضافة حديث
            </Button>
          ) : undefined
        }
      />

      {hadithsQuery.error ? (
        <ErrorAlert error={hadithsQuery.error} onRetry={hadithsQuery.reload} />
      ) : null}

      <Paper sx={{ p: 2, mb: 2.5 }}>
        <Stack spacing={2}>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
            <TextField
              fullWidth
              placeholder="ابحث برقم الحديث أو النص…"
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
              label="الباب"
              value={chapterId}
              onChange={(event) => {
                setChapterId(event.target.value);
                setPage(0);
              }}
              sx={{ minWidth: 220 }}
            >
              <MenuItem value="">كل الأبواب</MenuItem>
              {chapters.map((chapter) => (
                <MenuItem key={chapter.id} value={chapter.id}>
                  {chapter.number}. {chapter.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>

          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            alignItems={{ sm: "center" }}
          >
            <Autocomplete
              options={narrators}
              value={selectedNarrator}
              onChange={(_event, value) => {
                setNarratorId(value?.id ?? "");
                setPage(0);
              }}
              getOptionLabel={(option) =>
                option.fullName
                  ? `${option.name} — ${option.fullName}`
                  : option.name
              }
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="تصفية حسب راوٍ"
                  placeholder="اسم الراوي…"
                />
              )}
              sx={{ minWidth: { sm: 320 } }}
              noOptionsText="لا يوجد راوٍ مطابق"
            />
            {search || chapterId || status || narratorId ? (
              <Button size="small" onClick={clearFilters}>
                مسح التصفية
              </Button>
            ) : null}
            <Box sx={{ flex: 1 }} />
            <Typography variant="body2" color="text.secondary">
              النتائج: {filtered.length} حديثًا
            </Typography>
          </Stack>
        </Stack>
      </Paper>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ArticleOutlinedIcon />}
          title={
            (hadithsQuery.data?.length ?? 0) > 0
              ? "لا توجد أحاديث مطابقة"
              : "لم تُضف أي أحاديث بعد"
          }
          description={
            (hadithsQuery.data?.length ?? 0) > 0
              ? "جرّب تغيير البحث أو التصفية."
              : canManage
                ? "أضف أول حديث، ثم ابنِ طريق إسناد أو أكثر من خلال محرر الأسانيد."
                : "لا توجد أحاديث منشورة حاليًا."
          }
          actionLabel={
            canManage && (hadithsQuery.data?.length ?? 0) === 0
              ? "إضافة حديث"
              : undefined
          }
          onAction={() => navigate("/hadiths/new")}
        />
      ) : (
        <Paper sx={{ overflow: "hidden" }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell width={90}>الرقم</TableCell>
                  <TableCell>الباب</TableCell>
                  <TableCell>النص</TableCell>
                  <TableCell width={90}>الطرق</TableCell>
                  {canManage ? (
                    <TableCell align="left" width={130}>
                      إجراءات
                    </TableCell>
                  ) : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {paged.map((hadith) => (
                  <TableRow key={hadith.id} hover onClick={(event) => {
                    if ((event.target as Element).closest("a, button")) return;
                    navigate(`/hadiths/${hadith.id}`);
                  }} sx={{ cursor: "pointer", "&:hover": { bgcolor: "action.hover" } }}>
                    <TableCell>
                      <Link
                        component={RouterLink}
                        to={`/hadiths/${hadith.id}`}
                        underline="hover"
                        sx={{ fontWeight: 700 }}
                      >
                        {hadith.number}
                      </Link>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 220 }}>
                      <Typography variant="body2">
                        {chapterById.get(hadith.chapterId)?.name ??
                          "باب غير معروف"}
                      </Typography>
                    </TableCell>
                    <TableCell sx={{ maxWidth: 500 }}>
                      <Link component={RouterLink} to={`/hadiths/${hadith.id}`} underline="hover" color="text.primary" sx={{ display: "block", fontWeight: 600 }}>
                        {truncateText(hadith.text, 110) || "بدون نص بعد"}
                      </Link>
                      {hadith.isnads[0]?.narrators.length ? (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: "block", mt: 0.5 }}
                          noWrap
                        >
                          {chainLabel(hadith.isnads[0].narrators, narratorById)}
                        </Typography>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={hadith.isnads.length}
                        size="small"
                        variant="outlined"
                      />
                    </TableCell>
                    {canManage ? (
                      <TableCell align="left">
                        <Tooltip title="عرض التفاصيل">
                          <IconButton
                            size="small"
                            onClick={() => navigate(`/hadiths/${hadith.id}`)}
                            aria-label="عرض التفاصيل"
                          >
                            <VisibilityOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="تعديل">
                          <IconButton
                            size="small"
                            onClick={() =>
                              navigate(`/hadiths/${hadith.id}/edit`)
                            }
                            aria-label="تعديل"
                          >
                            <EditOutlinedIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="حذف">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(hadith);
                            }}
                            aria-label="حذف"
                          >
                            <DeleteOutlineIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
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
              `${from}–${to} من ${count}`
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
        title="حذف الحديث"
        description={
          deleteTarget
            ? `سيتم حذف الحديث رقم ${deleteTarget.number} وجميع طرق إسناده (${deleteTarget.isnads.length}). لا يمكن التراجع إلا من نسخة احتياطية.`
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

      <Notification
        open={Boolean(notification)}
        message={notification}
        onClose={() => setNotification("")}
      />
    </>
  );
}
