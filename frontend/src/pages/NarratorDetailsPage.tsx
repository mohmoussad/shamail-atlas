import { useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemText,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import NumbersOutlinedIcon from "@mui/icons-material/NumbersOutlined";
import { useNarrator, useNarratorStatistics } from "../data/hooks";
import { useWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { PageHeader } from "../components/PageHeader";
import { LoadingState } from "../components/LoadingState";
import { ErrorAlert } from "../components/ErrorAlert";
import { StatCard } from "../components/StatCard";
import { GenerationChip } from "../components/Chips";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Notification } from "../components/Notification";
import { formatYear } from "../utils/format";

export function NarratorDetailsPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const writes = useWrites();
  const canManage = writes !== null;
  const narratorQuery = useNarrator(id || null);
  const statsQuery = useNarratorStatistics(id || null);
  useDocumentTitle(narratorQuery.data?.name ?? "بيانات الراوي");

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<unknown>(null);
  const [notification, setNotification] = useState("");

  const narrator = narratorQuery.data;
  const stats = statsQuery.data;

  if (narratorQuery.loading && !narrator) {
    return <LoadingState label="جارٍ تحميل بيانات الراوي…" />;
  }

  if (narratorQuery.error) {
    return (
      <>
        <PageHeader title="بيانات الراوي" />
        <ErrorAlert
          error={narratorQuery.error}
          onRetry={narratorQuery.reload}
        />
      </>
    );
  }

  if (!narrator) return null;

  const used = (stats?.distinctHadiths ?? 0) > 0;

  const handleDelete = async () => {
    if (!writes) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await writes.deleteNarrator(narrator.id);
      navigate("/narrators");
    } catch (error) {
      setDeleteError(error);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <Button component={RouterLink} to={`/graph?narrator=${id}`}>
        عرض شبكة الراوي
      </Button>
      <Button
        startIcon={<ArrowForwardIcon />}
        onClick={() => navigate("/narrators")}
        sx={{ mb: 1.5 }}
        size="small"
      >
        عودة إلى الرواة
      </Button>

      <PageHeader
        title={narrator.name}
        subtitle={narrator.fullName || "لم يُسجل اسم كامل لهذا الراوي."}
        actions={
          canManage ? (
            <>
              <Button
                variant="outlined"
                startIcon={<EditOutlinedIcon />}
                onClick={() => navigate(`/narrators/${narrator.id}/edit`)}
              >
                تعديل
              </Button>
              <Tooltip
                title={
                  used
                    ? "لا يمكن حذف راوٍ مرتبط بإسناد قائم"
                    : "حذف الراوي نهائيًا"
                }
              >
                <span>
                  <Button
                    variant="outlined"
                    color="error"
                    startIcon={<DeleteOutlineIcon />}
                    disabled={used}
                    onClick={() => {
                      setDeleteError(null);
                      setConfirmDelete(true);
                    }}
                  >
                    حذف
                  </Button>
                </span>
              </Tooltip>
            </>
          ) : undefined
        }
      />

      {statsQuery.error ? (
        <ErrorAlert
          error={statsQuery.error}
          title="تعذر تحميل إحصاءات الراوي"
          onRetry={statsQuery.reload}
        />
      ) : null}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 2fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Paper sx={{ p: 2.5 }}>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <GenerationChip generation={narrator.generation} />
              {narrator.tabaqa !== null ? (
                <Chip
                  label={`الطبقة: ${narrator.tabaqa}`}
                  size="small"
                  variant="outlined"
                />
              ) : null}
            </Stack>

            <Box>
              <Typography variant="subtitle2" color="text.secondary">
                الأسماء البديلة والكنى
              </Typography>
              {narrator.aliases.length > 0 ? (
                <Stack
                  direction="row"
                  spacing={0.75}
                  flexWrap="wrap"
                  useFlexGap
                  sx={{ mt: 0.75 }}
                >
                  {narrator.aliases.map((alias) => (
                    <Chip key={alias} label={alias} size="small" />
                  ))}
                </Stack>
              ) : (
                <Typography variant="body2">لم تُسجل أسماء بديلة.</Typography>
              )}
            </Box>

            <Divider />

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 1.5,
              }}
            >
              <InfoItem
                label="سنة الميلاد"
                value={formatYear(narrator.birthYear)}
              />
              <InfoItem
                label="سنة الوفاة"
                value={formatYear(narrator.deathYear)}
              />
              <InfoItem
                label="مكان الميلاد"
                value={narrator.birthPlace || "—"}
              />
              <InfoItem
                label="أماكن الإقامة"
                value={
                  narrator.residence.length
                    ? narrator.residence.join("، ")
                    : "—"
                }
              />
            </Box>

            {narrator.biography ? (
              <>
                <Divider />
                <Box>
                  <Typography
                    variant="subtitle2"
                    color="text.secondary"
                    sx={{ mb: 0.5 }}
                  >
                    ترجمة موجزة
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                    {narrator.biography}
                  </Typography>
                </Box>
              </>
            ) : null}

            {narrator.references.length > 0 ? (
              <>
                <Divider />
                <Box>
                  <Typography
                    variant="subtitle2"
                    color="text.secondary"
                    sx={{ mb: 0.5 }}
                  >
                    المراجع
                  </Typography>
                  <List dense disablePadding>
                    {narrator.references.map((reference, index) => (
                      <ListItem key={`${reference}-${index}`} disableGutters>
                        <ListItemText
                          primary={reference}
                          primaryTypographyProps={{ variant: "body2" }}
                        />
                      </ListItem>
                    ))}
                  </List>
                </Box>
              </>
            ) : null}

            {narrator.notes ? (
              <>
                <Divider />
                <Box>
                  <Typography
                    variant="subtitle2"
                    color="text.secondary"
                    sx={{ mb: 0.5 }}
                  >
                    ملاحظات
                  </Typography>
                  <Typography variant="body2" sx={{ whiteSpace: "pre-wrap" }}>
                    {narrator.notes}
                  </Typography>
                </Box>
              </>
            ) : null}
          </Stack>
        </Paper>

        <Stack spacing={3}>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
              gap: 2,
            }}
          >
            <StatCard
              label="الأحاديث المميزة"
              value={stats?.distinctHadiths ?? "—"}
              icon={<ArticleOutlinedIcon />}
            />
            <StatCard
              label="طرق الإسناد"
              value={stats?.isnadPaths ?? "—"}
              icon={<AccountTreeOutlinedIcon />}
              tone="success"
            />
            <StatCard
              label="مرات الظهور داخل الطرق"
              value={stats?.occurrences ?? "—"}
              icon={<NumbersOutlinedIcon />}
              tone="info"
            />
          </Box>

          <Alert severity="info">
            العلاقات التالية مستخرجة فقط من الأسانيد الموجودة في هذه المجموعة،
            وليست قائمة شاملة بالشيوخ والتلاميذ تاريخيًا. تُعدّ علاقة «شيخ» بين
            راوٍ ومن يليه في الطريق المخزن، و«تلميذ» بين راوٍ ومن يسبقه.
          </Alert>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: 3,
            }}
          >
            <RelationList
              title="الشيوخ المرصودون في البيانات"
              empty="لم تُرصد علاقة شيخ مباشرة في الأسانيد المحفوظة."
              relations={stats?.teachers ?? []}
            />
            <RelationList
              title="التلاميذ المرصودون في البيانات"
              empty="لم تُرصد علاقة تلميذ مباشرة في الأسانيد المحفوظة."
              relations={stats?.students ?? []}
            />
          </Box>

          <Paper sx={{ p: 2.5 }}>
            <Typography variant="h6" sx={{ mb: 1.5 }}>
              الأبواب المرتبطة
            </Typography>
            {stats?.chapters.length ? (
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {stats.chapters.map((chapter) => (
                  <Chip
                    key={chapter.chapterId}
                    label={`${chapter.chapterName ?? chapter.chapterId} (${chapter.count})`}
                    component={RouterLink}
                    to={`/hadiths?chapterId=${chapter.chapterId}`}
                    clickable
                    variant="outlined"
                  />
                ))}
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                لا توجد أبواب مرتبطة بعد.
              </Typography>
            )}
          </Paper>
        </Stack>
      </Box>

      <Paper sx={{ mt: 3, overflow: "hidden" }}>
        <Box sx={{ px: 2.5, py: 2 }}>
          <Typography variant="h6">الأحاديث المرتبطة</Typography>
          <Typography variant="caption" color="text.secondary">
            الأحاديث التي يظهر فيها هذا الراوي في أي طريق إسناد.
          </Typography>
        </Box>
        <Divider />
        {stats?.hadiths.length ? (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>رقم الحديث</TableCell>
                  <TableCell>الباب</TableCell>
                  <TableCell>النص</TableCell>
                  <TableCell>طرق الإسناد</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {stats.hadiths.map((hadith) => (
                  <TableRow key={hadith.id} hover>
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
                    <TableCell>{hadith.chapterName ?? "—"}</TableCell>
                    <TableCell sx={{ maxWidth: 460 }}>
                      <Typography variant="body2">
                        {hadith.textPreview || "بدون نص بعد"}
                      </Typography>
                    </TableCell>
                    <TableCell>{hadith.isnadCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        ) : (
          <Box sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>
            <Typography variant="body2">
              لا يظهر هذا الراوي في أي حديث محفوظ بعد.
            </Typography>
          </Box>
        )}
      </Paper>

      <ConfirmDialog
        open={confirmDelete}
        title="حذف الراوي"
        description={`سيتم حذف «${narrator.name}» نهائيًا. لا يمكن التراجع إلا من نسخة احتياطية.`}
        confirmLabel="حذف نهائي"
        confirmColor="error"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => {
          setConfirmDelete(false);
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

      <Box sx={{ mt: 3, display: "flex", justifyContent: "flex-start" }}>
        <Tooltip title="إحصاءات الراوي">
          <IconButton
            onClick={() => statsQuery.reload()}
            aria-label="تحديث الإحصاءات"
          >
            <NumbersOutlinedIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {value}
      </Typography>
    </Box>
  );
}

function RelationList({
  title,
  empty,
  relations,
}: {
  title: string;
  empty: string;
  relations: Array<{ narratorId: string; narratorName: string; count: number }>;
}) {
  return (
    <Paper sx={{ p: 2.5 }}>
      <Typography variant="h6" sx={{ mb: 1.5 }}>
        {title}
      </Typography>
      {relations.length ? (
        <Stack spacing={0.5}>
          {relations.map((relation) => (
            <Box
              key={relation.narratorId}
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 1,
                py: 0.75,
                borderBottom: "1px solid",
                borderColor: "divider",
                "&:last-of-type": { borderBottom: 0 },
              }}
            >
              <Link
                component={RouterLink}
                to={`/narrators/${relation.narratorId}`}
                underline="hover"
                sx={{ fontWeight: 600 }}
              >
                {relation.narratorName}
              </Link>
              <Chip
                label={`${relation.count} مرة`}
                size="small"
                variant="outlined"
              />
            </Box>
          ))}
        </Stack>
      ) : (
        <Typography variant="body2" color="text.secondary">
          {empty}
        </Typography>
      )}
    </Paper>
  );
}
