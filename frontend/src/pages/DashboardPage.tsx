import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Divider,
  List,
  ListItemButton,
  ListItemText,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ArticleOutlinedIcon from "@mui/icons-material/ArticleOutlined";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import AddIcon from "@mui/icons-material/Add";
import BackupOutlinedIcon from "@mui/icons-material/BackupOutlined";
import AutoStoriesOutlinedIcon from "@mui/icons-material/AutoStoriesOutlined";
import { useStatistics } from "../data/hooks";
import { useAppMode, useWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { PageHeader } from "../components/PageHeader";
import { StatCard } from "../components/StatCard";
import { LoadingState } from "../components/LoadingState";
import { ErrorAlert } from "../components/ErrorAlert";
import { StatusChip, GenerationChip } from "../components/Chips";

export function DashboardPage() {
  useDocumentTitle("لوحة التحكم");
  const navigate = useNavigate();
  const query = useStatistics();
  const mode = useAppMode();
  const writes = useWrites();
  const canManage = writes !== null;

  if (query.loading && !query.data) {
    return <LoadingState label="جارٍ حساب الإحصاءات…" />;
  }

  if (query.error && !query.data) {
    return (
      <>
        <PageHeader title="لوحة التحكم" />
        <ErrorAlert error={query.error} onRetry={query.reload} />
      </>
    );
  }

  const stats = query.data;
  if (!stats) return null;

  return (
    <>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}><Button component={RouterLink} to="/graph">خريطة الأسانيد</Button><Button component={RouterLink} to="/analytics/narrators">إحصائيات الرواة</Button></Stack>
      <PageHeader
        title="لوحة التحكم"
        subtitle={
          mode === "public"
            ? "نظرة عامة على الأحاديث والأسانيد المنشورة من الشمائل المحمدية."
            : "نظرة سريعة على مجموعة البيانات المحلية لأسانيد الشمائل المحمدية."
        }
        actions={
          canManage ? (
            <>
              <Button
                variant="contained"
                startIcon={<AddIcon />}
                onClick={() => navigate("/hadiths/new")}
              >
                إضافة حديث
              </Button>
              <Button
                variant="outlined"
                startIcon={<PeopleOutlineIcon />}
                onClick={() => navigate("/narrators/new")}
              >
                إضافة راوٍ
              </Button>
            </>
          ) : undefined
        }
      />

      {canManage && !stats.integrity.ok ? (
        <Alert severity="warning" sx={{ mb: 3 }}>
          توجد {stats.integrity.issues.length} ملاحظة سلامة بيانات. راجع صفحة النسخ
          والبيانات أو الملفات المحلية.
        </Alert>
      ) : null}

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr 1fr",
            md: "repeat(4, minmax(0, 1fr))",
          },
          gap: 2,
          mb: 2,
        }}
      >
        <StatCard
          label="إجمالي الأحاديث"
          value={stats.totals.hadiths}
          icon={<ArticleOutlinedIcon />}
          tone="primary"
        />
        <StatCard
          label="إجمالي الرواة"
          value={stats.totals.narrators}
          icon={<PeopleOutlineIcon />}
          tone="info"
        />
        <StatCard
          label="إجمالي الأبواب"
          value={stats.totals.chapters}
          icon={<MenuBookOutlinedIcon />}
          tone="secondary"
        />
        <StatCard
          label="إجمالي طرق الإسناد"
          value={stats.totals.isnads}
          icon={<AccountTreeOutlinedIcon />}
          tone="success"
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "repeat(3, minmax(0, 1fr))" },
          gap: 2,
          mb: 4,
        }}
      >
        <StatCard
          label="الأحاديث قيد المراجعة"
          value={stats.statusCounts.reviewed}
          icon={<EditNoteOutlinedIcon />}
          tone="warning"
          hint="حالة: قيد المراجعة"
        />
        <StatCard
          label="الأحاديث التي تم التحقق منها"
          value={stats.statusCounts.verified}
          icon={<VerifiedOutlinedIcon />}
          tone="success"
          hint="تحقق بنيوي، وليس تحققًا علميًا"
        />
        <StatCard
          label="الأحاديث المسودة"
          value={stats.statusCounts.draft}
          icon={<ArticleOutlinedIcon />}
          tone="secondary"
          hint="قابلة للنقص والتعديل"
        />
      </Box>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1.6fr 1fr" },
          gap: 3,
        }}
      >
        <Paper sx={{ overflow: "hidden" }}>
          <Box
            sx={{
              px: 2.5,
              py: 2,
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Box>
              <Typography variant="h6">أحدث الأحاديث</Typography>
              <Typography variant="caption" color="text.secondary">
                آخر ما أُضيف إلى ملف الأحاديث
              </Typography>
            </Box>
            <Button size="small" component={RouterLink} to="/hadiths">
              عرض الكل
            </Button>
          </Box>
          <Divider />
          {stats.recentHadiths.length === 0 ? (
            <Box sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>
              <AutoStoriesOutlinedIcon sx={{ fontSize: 40, mb: 1, opacity: 0.5 }} />
              <Typography variant="body2">لا توجد أحاديث بعد.</Typography>
              {canManage ? (
                <Button
                  size="small"
                  sx={{ mt: 1 }}
                  onClick={() => navigate("/hadiths/new")}
                >
                  أضف أول حديث
                </Button>
              ) : null}
            </Box>
          ) : (
            <List disablePadding>
              {stats.recentHadiths.map((hadith) => (
                <ListItemButton
                  key={hadith.id}
                  onClick={() => navigate(`/hadiths/${hadith.id}`)}
                  sx={{ py: 1.5, px: 2.5, alignItems: "flex-start" }}
                >
                  <Box
                    sx={{
                      minWidth: 54,
                      height: 40,
                      borderRadius: 2,
                      bgcolor: "rgba(17,92,76,0.08)",
                      color: "primary.main",
                      display: "grid",
                      placeItems: "center",
                      fontWeight: 700,
                      ml: 2,
                    }}
                  >
                    {hadith.number}
                  </Box>
                  <ListItemText
                    primary={
                      <Box
                        component="span"
                        sx={{ display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}
                      >
                        <Box component="span" sx={{ fontWeight: 600 }}>
                          {hadith.textPreview || "بدون نص بعد"}
                        </Box>
                        <StatusChip status={hadith.status} />
                      </Box>
                    }
                    secondary={
                      <Box component="span" sx={{ display: "block", mt: 0.5 }}>
                        {hadith.chapterName ?? "باب غير معروف"} ·{" "}
                        {hadith.isnadCount} طريق إسناد
                      </Box>
                    }
                  />
                </ListItemButton>
              ))}
            </List>
          )}
        </Paper>

        <Stack spacing={3}>
          <Paper sx={{ overflow: "hidden" }}>
            <Box sx={{ px: 2.5, py: 2 }}>
              <Typography variant="h6">أحدث الرواة</Typography>
              <Typography variant="caption" color="text.secondary">
                آخر ما أُضيف إلى ملف الرواة
              </Typography>
            </Box>
            <Divider />
            {stats.recentNarrators.length === 0 ? (
              <Box sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>
                <Typography variant="body2">لا يوجد رواة بعد.</Typography>
                {canManage ? (
                  <Button
                    size="small"
                    sx={{ mt: 1 }}
                    onClick={() => navigate("/narrators/new")}
                  >
                    أضف أول راوٍ
                  </Button>
                ) : null}
              </Box>
            ) : (
              <List disablePadding>
                {stats.recentNarrators.map((narrator) => (
                  <ListItemButton
                    key={narrator.id}
                    onClick={() => navigate(`/narrators/${narrator.id}`)}
                  >
                    <ListItemText
                      primary={narrator.name}
                      secondary={narrator.fullName || "دون اسم كامل مسجل"}
                      primaryTypographyProps={{ fontWeight: 600 }}
                    />
                    <GenerationChip generation={narrator.generation} />
                  </ListItemButton>
                ))}
              </List>
            )}
          </Paper>

          <Paper sx={{ p: 2.5 }}>
            <Stack spacing={1.5}>
              <Typography variant="h6">اختصارات</Typography>
              {canManage ? (
                <Button
                  variant="outlined"
                  startIcon={<BackupOutlinedIcon />}
                  onClick={() => navigate("/data")}
                  sx={{ justifyContent: "flex-start" }}
                >
                  إنشاء نسخة احتياطية الآن
                </Button>
              ) : null}
              <Button
                variant="outlined"
                startIcon={<MenuBookOutlinedIcon />}
                onClick={() => navigate("/chapters")}
                sx={{ justifyContent: "flex-start" }}
              >
                تصفح الأبواب
              </Button>
              <Typography variant="caption" color="text.secondary">
                {canManage
                  ? "البيانات محفوظة في ملفات JSON محلية ويمكن نسخها أو تصديرها في أي وقت."
                  : "هذه نسخة قراءة فقط تعمل من ملفات JSON منشورة مع الموقع."}
              </Typography>
            </Stack>
          </Paper>
        </Stack>
      </Box>

      <Box sx={{ mt: 4, textAlign: "center" }}>
        <Typography variant="caption" color="text.secondary">
          جميع الإحصاءات محسوبة مباشرة من الأسانيد المحفوظة. لا تُستنتج الأنساب أو
          العلاقات التاريخية تلقائيًا.
        </Typography>
      </Box>
    </>
  );
}
