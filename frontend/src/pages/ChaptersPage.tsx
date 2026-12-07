import { useMemo, useState } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Link,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import type { Chapter } from "@shamail/shared";
import { matchesArabicQuery } from "@shamail/shared";
import { useChapters, useHadiths } from "../data/hooks";
import { useAppMode, useWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { PageHeader } from "../components/PageHeader";
import { LoadingState } from "../components/LoadingState";
import { ErrorAlert } from "../components/ErrorAlert";
import { EmptyState } from "../components/EmptyState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Notification } from "../components/Notification";

interface ChapterDialogState {
  open: boolean;
  chapter: Chapter | null;
}

export function ChaptersPage() {
  useDocumentTitle("الأبواب");
  const mode = useAppMode();
  const writes = useWrites();
  const canManage = writes !== null;
  const chaptersQuery = useChapters();
  const hadithsQuery = useHadiths();

  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<ChapterDialogState>({
    open: false,
    chapter: null,
  });
  const [form, setForm] = useState({ number: "", name: "", notes: "" });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<unknown>(null);
  const [deleteTarget, setDeleteTarget] = useState<Chapter | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [notification, setNotification] = useState("");

  const counts = useMemo(() => {
    const map = new Map<string, number>();
    (hadithsQuery.data ?? []).forEach((hadith) => {
      map.set(hadith.chapterId, (map.get(hadith.chapterId) ?? 0) + 1);
    });
    return map;
  }, [hadithsQuery.data]);

  const chapters = useMemo(
    () =>
      [...(chaptersQuery.data ?? [])]
        .filter((chapter) =>
          search.trim()
            ? matchesArabicQuery(chapter.name, search) ||
              matchesArabicQuery(chapter.notes, search)
            : true,
        )
        .sort((a, b) => a.number - b.number),
    [chaptersQuery.data, search],
  );

  const openAdd = () => {
    const maximum = Math.max(
      0,
      ...(chaptersQuery.data ?? []).map((chapter) => chapter.number),
    );
    setForm({ number: String(maximum + 1), name: "", notes: "" });
    setFormError(null);
    setDialog({ open: true, chapter: null });
  };

  const openEdit = (chapter: Chapter) => {
    setForm({
      number: String(chapter.number),
      name: chapter.name,
      notes: chapter.notes ?? "",
    });
    setFormError(null);
    setDialog({ open: true, chapter });
  };

  const handleSave = async () => {
    const number = Number(form.number);
    if (!form.number.trim() || !Number.isInteger(number) || number <= 0) {
      setFormError(
        new Error("رقم الباب يجب أن يكون عددًا صحيحًا أكبر من صفر."),
      );
      return;
    }
    if (!form.name.trim()) {
      setFormError(new Error("اسم الباب مطلوب."));
      return;
    }

    setSaving(true);
    setFormError(null);
    if (!writes) return;
    try {
      if (dialog.chapter) {
        await writes.updateChapter(dialog.chapter.id, {
          number,
          name: form.name.trim(),
          notes: form.notes,
        });
        setNotification("تم تحديث الباب.");
      } else {
        await writes.createChapter({
          number,
          name: form.name.trim(),
          notes: form.notes,
        });
        setNotification("تمت إضافة الباب.");
      }
      setDialog({ open: false, chapter: null });
      chaptersQuery.reload();
      hadithsQuery.reload();
    } catch (error) {
      setFormError(error);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || !writes) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await writes.deleteChapter(deleteTarget.id);
      setNotification(`تم حذف الباب «${deleteTarget.name}».`);
      setDeleteTarget(null);
      chaptersQuery.reload();
      hadithsQuery.reload();
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeleting(false);
    }
  };

  if (chaptersQuery.loading && !chaptersQuery.data) {
    return <LoadingState label="جارٍ تحميل الأبواب…" />;
  }

  return (
    <>
      <PageHeader
        title="الأبواب"
        subtitle={
          mode === "public"
            ? "تصفح أبواب كتاب الشمائل والأحاديث المنشورة تحت كل باب."
            : "تنظيم الأحاديث ضمن أبواب كتاب الشمائل. أرقام الأبواب فريدة."
        }
        actions={
          canManage ? (
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={openAdd}
            >
              إضافة باب
            </Button>
          ) : undefined
        }
      />

      {chaptersQuery.error ? (
        <ErrorAlert
          error={chaptersQuery.error}
          onRetry={chaptersQuery.reload}
        />
      ) : null}

      <Paper sx={{ p: 2, mb: 2.5 }}>
        <TextField
          fullWidth
          placeholder="ابحث في أسماء الأبواب وملاحظاتها…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
      </Paper>

      {chapters.length === 0 ? (
        <EmptyState
          icon={<MenuBookOutlinedIcon />}
          title={
            (chaptersQuery.data?.length ?? 0) > 0
              ? "لا توجد أبواب مطابقة"
              : "لم تُضف أي أبواب بعد"
          }
          description={
            (chaptersQuery.data?.length ?? 0) > 0
              ? "جرّب عبارة بحث أخرى."
              : canManage
                ? "أضف أبواب الكتاب أولًا، ثم اربط كل حديث ببابه من نموذج الحديث."
                : "لا توجد أبواب في البيانات المنشورة حاليًا."
          }
          actionLabel={
            canManage && (chaptersQuery.data?.length ?? 0) === 0
              ? "إضافة باب"
              : undefined
          }
          onAction={openAdd}
        />
      ) : (
        <Paper sx={{ overflow: "hidden" }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell width={100}>الرقم</TableCell>
                  <TableCell>اسم الباب</TableCell>
                  <TableCell>عدد الأحاديث</TableCell>
                  <TableCell>ملاحظات</TableCell>
                  {canManage ? (
                    <TableCell align="left">إجراءات</TableCell>
                  ) : null}
                </TableRow>
              </TableHead>
              <TableBody>
                {chapters.map((chapter) => {
                  const count = counts.get(chapter.id) ?? 0;
                  return (
                    <TableRow key={chapter.id} hover>
                      <TableCell>
                        <Chip
                          label={chapter.number}
                          size="small"
                          sx={{
                            bgcolor: "rgba(17,92,76,0.08)",
                            fontWeight: 700,
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography sx={{ fontWeight: 600 }}>
                          {chapter.name}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        {count > 0 ? (
                          <Link
                            component={RouterLink}
                            to={`/hadiths?chapterId=${chapter.id}`}
                            underline="hover"
                          >
                            {count} حديث
                          </Link>
                        ) : (
                          <Typography variant="body2" color="text.secondary">
                            لا أحاديث
                          </Typography>
                        )}
                      </TableCell>
                      <TableCell sx={{ maxWidth: 360 }}>
                        <Typography
                          variant="body2"
                          color="text.secondary"
                          noWrap
                          title={chapter.notes}
                        >
                          {chapter.notes || "—"}
                        </Typography>
                      </TableCell>
                      {canManage ? (
                        <TableCell align="left">
                          <Tooltip title="تعديل">
                            <IconButton
                              size="small"
                              onClick={() => openEdit(chapter)}
                              aria-label="تعديل الباب"
                            >
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </Tooltip>
                          <Tooltip
                            title={
                              count > 0
                                ? "لا يمكن حذف باب مرتبط بأحاديث"
                                : "حذف الباب"
                            }
                          >
                            <span>
                              <IconButton
                                size="small"
                                color="error"
                                disabled={count > 0}
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeleteTarget(chapter);
                                }}
                                aria-label="حذف الباب"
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
        </Paper>
      )}

      <Dialog
        open={dialog.open}
        onClose={
          saving ? undefined : () => setDialog({ open: false, chapter: null })
        }
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>
          {dialog.chapter ? "تعديل الباب" : "إضافة باب"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {formError ? (
              <ErrorAlert error={formError} title="تعذر حفظ الباب" />
            ) : null}
            <Stack direction="row" spacing={2}>
              <TextField
                label="رقم الباب"
                required
                value={form.number}
                onChange={(event) =>
                  setForm({ ...form, number: event.target.value })
                }
                inputProps={{ inputMode: "numeric" }}
                sx={{ width: 150 }}
                autoFocus
              />
              <TextField
                label="اسم الباب"
                required
                fullWidth
                value={form.name}
                onChange={(event) =>
                  setForm({ ...form, name: event.target.value })
                }
              />
            </Stack>
            <TextField
              label="ملاحظات"
              value={form.notes}
              onChange={(event) =>
                setForm({ ...form, notes: event.target.value })
              }
              multiline
              minRows={3}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => setDialog({ open: false, chapter: null })}
            disabled={saving}
          >
            إلغاء
          </Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? "جارٍ الحفظ…" : "حفظ"}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف الباب"
        description={
          deleteTarget
            ? `سيتم حذف الباب «${deleteTarget.name}» نهائيًا. لا يمكن التراجع إلا من نسخة احتياطية.`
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
