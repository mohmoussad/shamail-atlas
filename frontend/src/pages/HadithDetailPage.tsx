import { useMemo, useState, type ReactNode } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Box,
  Button,
  Chip,
  Divider,
  FormControlLabel,
  Link,
  Paper,
  Stack,
  Switch,
  Typography,
} from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import SwapVertOutlinedIcon from "@mui/icons-material/SwapVertOutlined";
import { useChapters, useHadith, useHadiths, useNarrators } from "../data/hooks";
import { useWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { PageHeader } from "../components/PageHeader";
import { LoadingState } from "../components/LoadingState";
import { ErrorAlert } from "../components/ErrorAlert";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { StatusChip, TerminationChip } from "../components/Chips";
import { ChainDisplay } from "../components/ChainDisplay";

export function HadithDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const writes = useWrites();
  const canManage = writes !== null;
  const hadithQuery = useHadith(id || null);
  const chaptersQuery = useChapters();
  const narratorsQuery = useNarrators();
  const hadithsQuery = useHadiths();
  const hadith = hadithQuery.data;
  useDocumentTitle(hadith ? `الحديث رقم ${hadith.number}` : "تفاصيل الحديث");

  const [reversed, setReversed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);

  const sorted = useMemo(
    () => [...(hadithsQuery.data ?? [])].sort((a, b) => a.number - b.number),
    [hadithsQuery.data],
  );
  const currentIndex = sorted.findIndex((item) => item.id === id);
  const previous = currentIndex > 0 ? sorted[currentIndex - 1] : null;
  const next = currentIndex >= 0 && currentIndex < sorted.length - 1 ? sorted[currentIndex + 1] : null;
  const chapter = (chaptersQuery.data ?? []).find((item) => item.id === hadith?.chapterId);

  const handleDelete = async () => {
    if (!hadith || !writes) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await writes.deleteHadith(hadith.id);
      navigate("/hadiths");
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeleting(false);
    }
  };

  if (hadithQuery.loading && !hadith) {
    return <LoadingState label="جارٍ تحميل الحديث…" />;
  }

  if (hadithQuery.error) {
    return (
      <>
        <PageHeader title="تفاصيل الحديث" />
        <ErrorAlert error={hadithQuery.error} onRetry={hadithQuery.reload} />
      </>
    );
  }

  if (!hadith) return null;

  return (
    <>
      <Button component={RouterLink} to={`/graph?mode=hadith&id=${id}`}>عرض أسانيد الحديث ({hadith.isnads.length})</Button>
      <Button
        startIcon={<ArrowForwardIcon />}
        onClick={() => navigate("/hadiths")}
        sx={{ mb: 1.5 }}
        size="small"
      >
        عودة إلى الأحاديث
      </Button>

      <PageHeader
        title={`الحديث رقم ${hadith.number}`}
        subtitle={
          chapter ? (
            <Link
              component={RouterLink}
              to={`/hadiths?chapterId=${chapter.id}`}
              underline="hover"
            >
              الباب {chapter.number}: {chapter.name}
            </Link>
          ) : (
            "باب غير معروف"
          )
        }
        actions={
          <>
            <Button
              variant="outlined"
              startIcon={<ArrowBackIcon />}
              disabled={!previous}
              onClick={() => previous && navigate(`/hadiths/${previous.id}`)}
            >
              السابق
            </Button>
            <Button
              variant="outlined"
              endIcon={<ArrowForwardIcon />}
              disabled={!next}
              onClick={() => next && navigate(`/hadiths/${next.id}`)}
            >
              التالي
            </Button>
            {canManage ? (
              <>
                <Button
                  variant="contained"
                  startIcon={<EditOutlinedIcon />}
                  onClick={() => navigate(`/hadiths/${hadith.id}/edit`)}
                >
                  تعديل
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<DeleteOutlineIcon />}
                  onClick={() => {
                    setDeleteError(null);
                    setConfirmDelete(true);
                  }}
                >
                  حذف
                </Button>
              </>
            ) : null}
          </>
        }
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "2fr 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Stack spacing={3}>
          <Paper sx={{ p: { xs: 2, md: 3 } }}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
              <StatusChip status={hadith.status} />
              <Chip label={`${hadith.isnads.length} طريق إسناد`} variant="outlined" size="small" />
              <Chip label={`المعرّف: ${hadith.id}`} variant="outlined" size="small" sx={{ direction: "ltr" }} />
            </Stack>

            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.75 }}>
              نص الحديث
            </Typography>
            <Typography
              variant="body1"
              sx={{
                whiteSpace: "pre-wrap",
                fontSize: "1.08rem",
                lineHeight: 2.1,
                mb: 3,
              }}
            >
              {hadith.text.trim() || "لم يُدخل نص الحديث بعد."}
            </Typography>

            <Divider sx={{ mb: 2 }} />

            <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.75 }}>
              نص الإسناد الأصلي كما ورد
            </Typography>
            <Typography
              variant="body2"
              sx={{
                whiteSpace: "pre-wrap",
                bgcolor: "rgba(17,92,76,0.035)",
                borderRadius: 2,
                p: 1.5,
                fontFamily: '"Noto Sans Arabic Variable", serif',
              }}
            >
              {hadith.originalIsnadText.trim() || "لم يُدخل نص الإسناد الأصلي."}
            </Typography>

            {hadith.notes ? (
              <>
                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.75 }}>
                  ملاحظات
                </Typography>
                <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                  {hadith.notes}
                </Typography>
              </>
            ) : null}
          </Paper>

          <Box>
            <Stack
              direction={{ xs: "column", sm: "row" }}
              justifyContent="space-between"
              alignItems={{ xs: "flex-start", sm: "center" }}
              gap={1}
              sx={{ mb: 1.5 }}
            >
              <Box>
                <Typography variant="h5">طرق الإسناد</Typography>
                <Typography variant="caption" color="text.secondary">
                  كل طريق مستقل بترتيبه. لا يُعاد تركيب الأسانيد من العلاقات المشتركة.
                </Typography>
              </Box>
              <FormControlLabel
                control={
                  <Switch
                    checked={reversed}
                    onChange={(event) => setReversed(event.target.checked)}
                    size="small"
                  />
                }
                label={
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <SwapVertOutlinedIcon fontSize="small" />
                    <Typography variant="body2">عكس اتجاه العرض</Typography>
                  </Stack>
                }
              />
            </Stack>

            {hadith.isnads.length === 0 ? (
              <Paper variant="outlined" sx={{ p: 4, textAlign: "center" }}>
                <Typography variant="body2" color="text.secondary" sx={{ mb: canManage ? 1.5 : 0 }}>
                  لا توجد طرق إسناد محفوظة لهذا الحديث.
                </Typography>
                {canManage ? (
                  <Button
                    variant="outlined"
                    onClick={() => navigate(`/hadiths/${hadith.id}/edit`)}
                  >
                    إضافة إسناد
                  </Button>
                ) : null}
              </Paper>
            ) : (
              <Stack spacing={2.5}>
                {hadith.isnads.map((isnad, index) => (
                  <Paper key={isnad.id} sx={{ p: { xs: 2, md: 2.5 } }}>
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      flexWrap="wrap"
                      useFlexGap
                      spacing={1}
                      sx={{ mb: 2 }}
                    >
                      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                        <Chip label={`الطريق ${index + 1}`} color="primary" size="small" />
                        <Chip
                          label={`${isnad.narrators.length} راوٍ`}
                          size="small"
                          variant="outlined"
                        />
                        <TerminationChip termination={isnad.termination} />
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ direction: "ltr" }}>
                        {isnad.id}
                      </Typography>
                    </Stack>

                    <ChainDisplay
                      narratorIds={isnad.narrators}
                      narrators={narratorsQuery.data ?? []}
                      reversed={reversed}
                    />

                    {isnad.notes ? (
                      <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ mt: 1.5, whiteSpace: "pre-wrap" }}
                      >
                        {isnad.notes}
                      </Typography>
                    ) : null}
                  </Paper>
                ))}
              </Stack>
            )}
          </Box>
        </Stack>

        <Stack spacing={2}>
          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              بيانات المصدر
            </Typography>
            <Stack spacing={1.5}>
              <InfoRow label="الطبعة" value={hadith.source.edition || "—"} />
              <InfoRow
                label="الصفحة"
                value={hadith.source.page !== null ? String(hadith.source.page) : "—"}
              />
              <InfoRow label="الباب" value={chapter ? `${chapter.number}. ${chapter.name}` : "—"} />
              <InfoRow label="الحالة" value={<StatusChip status={hadith.status} />} />
            </Stack>
            <Divider sx={{ my: 2 }} />
            <Typography variant="caption" color="text.secondary">
              الحالة تعبّر عن مرحلة تحريرية في هذا التطبيق فقط. التحقق النهائي من النصوص
              والأسانيد مسؤولية بشرية.
            </Typography>
          </Paper>

          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              التنقل داخل الكتاب
            </Typography>
            <Stack spacing={1}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<ArrowBackIcon />}
                disabled={!previous}
                onClick={() => previous && navigate(`/hadiths/${previous.id}`)}
                sx={{ justifyContent: "flex-start" }}
              >
                {previous ? `الحديث السابق (${previous.number})` : "لا يوجد سابق"}
              </Button>
              <Button
                fullWidth
                variant="outlined"
                endIcon={<ArrowForwardIcon />}
                disabled={!next}
                onClick={() => next && navigate(`/hadiths/${next.id}`)}
                sx={{ justifyContent: "flex-start" }}
              >
                {next ? `الحديث التالي (${next.number})` : "لا يوجد تالٍ"}
              </Button>
            </Stack>
          </Paper>
        </Stack>
      </Box>

      <ConfirmDialog
        open={confirmDelete}
        title="حذف الحديث"
        description={`سيتم حذف الحديث رقم ${hadith.number} وجميع طرق إسناده (${hadith.isnads.length}). لا يمكن التراجع إلا من نسخة احتياطية.`}
        confirmLabel="حذف نهائي"
        confirmColor="error"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => {
          setConfirmDelete(false);
          setDeleteError(null);
        }}
      >
        {deleteError ? <ErrorAlert error={deleteError} title="تعذر الحذف" /> : null}
      </ConfirmDialog>
    </>
  );
}

function InfoRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, alignItems: "center" }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography component="div" variant="body2" sx={{ fontWeight: 600 }}>
        {value}
      </Typography>
    </Box>
  );
}
