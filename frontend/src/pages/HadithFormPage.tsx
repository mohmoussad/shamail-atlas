import { useEffect, useMemo, useRef, useState } from "react";
import {
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import {
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import AddIcon from "@mui/icons-material/Add";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import OpenInNewOutlinedIcon from "@mui/icons-material/OpenInNewOutlined";
import {
  HADITH_STATUSES,
  HADITH_STATUS_LABELS,
  type HadithInput,
  type HadithStatus,
  type Narrator,
} from "@shamail/shared";
import {
  useChapters,
  useHadith,
  useHadiths,
  useNarrators,
} from "../data/hooks";
import { useRequiredWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useUnsavedChanges } from "../hooks/useUnsavedChanges";
import { PageHeader } from "../components/PageHeader";
import { LoadingState } from "../components/LoadingState";
import { ErrorAlert } from "../components/ErrorAlert";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { IsnadBuilder } from "../components/IsnadBuilder";
import {
  createEmptyDraft,
  draftFromHadith,
  type HadithDraft,
} from "../types/hadithDraft";

type SaveAction = "return" | "new" | "next";

export function HadithFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  useDocumentTitle(isEdit ? "تعديل حديث" : "إضافة حديث");

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const writes = useRequiredWrites();

  const hadithQuery = useHadith(isEdit ? (id ?? null) : null);
  const chaptersQuery = useChapters();
  const narratorsQuery = useNarrators();
  const hadithsQuery = useHadiths();

  const [draft, setDraft] = useState<HadithDraft | null>(null);
  const [initializedKey, setInitializedKey] = useState("");
  const [dirty, setDirty] = useState(false);
  const [savingAction, setSavingAction] = useState<SaveAction | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [createdNarrators, setCreatedNarrators] = useState<Narrator[]>([]);
  const initializedKeyRef = useRef("");

  const { blocker, bypassNextNavigation } = useUnsavedChanges(dirty);

  const expectedKey = isEdit
    ? hadithQuery.data
      ? `edit:${hadithQuery.data.id}`
      : ""
    : `new:${location.key}`;

  useEffect(() => {
    if (!chaptersQuery.data || !narratorsQuery.data || !hadithsQuery.data) {
      return;
    }

    if (isEdit) {
      if (!hadithQuery.data) return;
      const key = `edit:${hadithQuery.data.id}`;
      if (initializedKeyRef.current === key) return;
      initializedKeyRef.current = key;
      setDraft(draftFromHadith(hadithQuery.data));
      setDirty(false);
      setInitializedKey(key);
      return;
    }

    const key = `new:${location.key}`;
    if (initializedKeyRef.current === key) return;
    const requestedNumber = Number(searchParams.get("number"));
    const maximum = (hadithsQuery.data ?? []).reduce(
      (max, hadith) => Math.max(max, hadith.number),
      0,
    );
    const number =
      Number.isInteger(requestedNumber) && requestedNumber > 0
        ? requestedNumber
        : maximum + 1;
    const chapterId =
      searchParams.get("chapterId") ??
      [...chaptersQuery.data].sort((a, b) => a.number - b.number)[0]?.id ??
      "";
    initializedKeyRef.current = key;
    setDraft(createEmptyDraft(number, chapterId));
    setDirty(false);
    setInitializedKey(key);
  }, [
    isEdit,
    id,
    location.key,
    searchParams,
    hadithQuery.data,
    chaptersQuery.data,
    narratorsQuery.data,
    hadithsQuery.data,
  ]);

  const allNarrators = useMemo(() => {
    const merged = [...(narratorsQuery.data ?? [])];
    const known = new Set(merged.map((narrator) => narrator.id));
    createdNarrators.forEach((narrator) => {
      if (!known.has(narrator.id)) {
        merged.push(narrator);
        known.add(narrator.id);
      }
    });
    return merged;
  }, [narratorsQuery.data, createdNarrators]);

  const chapters = useMemo(
    () => [...(chaptersQuery.data ?? [])].sort((a, b) => a.number - b.number),
    [chaptersQuery.data],
  );

  const updateField = <K extends keyof HadithDraft>(
    key: K,
    value: HadithDraft[K],
  ) => {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setDirty(true);
  };

  const handleNarratorCreated = (narrator: Narrator) => {
    setCreatedNarrators((current) =>
      current.some((item) => item.id === narrator.id)
        ? current
        : [...current, narrator],
    );
    narratorsQuery.reload();
  };

  const handleSave = async (action: SaveAction) => {
    if (!draft) return;
    setError(null);

    const number = Number(draft.number);
    if (!draft.number.trim() || !Number.isInteger(number) || number <= 0) {
      setError(new Error("رقم الحديث يجب أن يكون عددًا صحيحًا أكبر من صفر."));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (
      !draft.chapterId ||
      !chapters.some((chapter) => chapter.id === draft.chapterId)
    ) {
      setError(new Error("يجب اختيار باب موجود قبل حفظ الحديث."));
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    if (
      draft.status === "verified" &&
      !draft.isnads.some((path) => path.narrators.length > 0)
    ) {
      setError(
        new Error(
          "لا يمكن حفظ الحديث كـ«تم التحقق» قبل إضافة طريق إسناد غير فارغ على الأقل.",
        ),
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    let page: number | null = null;
    if (draft.sourcePage.trim()) {
      page = Number(draft.sourcePage);
      if (!Number.isInteger(page) || page <= 0) {
        setError(new Error("رقم الصفحة يجب أن يكون عددًا صحيحًا أكبر من صفر."));
        return;
      }
    }

    const payload: HadithInput = {
      number,
      chapterId: draft.chapterId,
      text: draft.text,
      originalIsnadText: draft.originalIsnadText,
      propheticRelation: draft.propheticRelation,
      isnads: draft.isnads.map((path) => ({
        ...(path.id ? { id: path.id } : {}),
        narrators: path.narrators,
        notes: path.notes,
        termination: path.termination,
      })),
      source: {
        edition: draft.sourceEdition.trim(),
        page,
      },
      status: draft.status,
      notes: draft.notes,
    };

    setSavingAction(action);
    try {
      const saved =
        isEdit && id
          ? await writes.updateHadith(id, payload)
          : await writes.createHadith(payload);

      setDirty(false);
      bypassNextNavigation();

      const nextNumber = saved.number + 1;
      const chapterQuery = `chapterId=${encodeURIComponent(saved.chapterId)}`;

      if (action === "return") {
        navigate("/hadiths");
      } else if (action === "new") {
        navigate(`/hadiths/new?number=${nextNumber}&${chapterQuery}`, {
          replace: true,
        });
      } else {
        const existingNext = (hadithsQuery.data ?? []).find(
          (hadith) => hadith.number === nextNumber && hadith.id !== saved.id,
        );
        if (existingNext) {
          navigate(`/hadiths/${existingNext.id}/edit`, { replace: true });
        } else {
          navigate(`/hadiths/new?number=${nextNumber}&${chapterQuery}`, {
            replace: true,
          });
        }
      }
    } catch (saveError) {
      setError(saveError);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setSavingAction(null);
    }
  };

  if (isEdit && hadithQuery.error) {
    return (
      <>
        <PageHeader title="تعديل حديث" />
        <ErrorAlert error={hadithQuery.error} onRetry={hadithQuery.reload} />
      </>
    );
  }

  if (
    (isEdit && hadithQuery.loading) ||
    chaptersQuery.loading ||
    narratorsQuery.loading ||
    hadithsQuery.loading
  ) {
    if (!draft) return <LoadingState label="جارٍ تحميل نموذج الحديث…" />;
  }

  if (chaptersQuery.error || narratorsQuery.error || hadithsQuery.error) {
    return (
      <>
        <PageHeader title={isEdit ? "تعديل حديث" : "إضافة حديث"} />
        <ErrorAlert
          error={
            chaptersQuery.error ?? narratorsQuery.error ?? hadithsQuery.error
          }
          onRetry={() => {
            chaptersQuery.reload();
            narratorsQuery.reload();
            hadithsQuery.reload();
          }}
        />
      </>
    );
  }

  if (!draft || initializedKey !== expectedKey) {
    return <LoadingState label="جارٍ تجهيز نموذج الحديث…" />;
  }

  const saving = savingAction !== null;

  return (
    <>
      <PageHeader
        title={isEdit ? `تعديل الحديث رقم ${draft.number}` : "إضافة حديث"}
        subtitle="أدخل نص الحديث وأصله، ثم ابنِ طريقًا أو أكثر بالترتيب من المترجم إلى صاحب الأصل."
        actions={
          dirty ? (
            <Chip
              label="تغييرات غير محفوظة"
              color="warning"
              variant="outlined"
            />
          ) : null
        }
      />

      {error ? <ErrorAlert error={error} title="تعذر حفظ الحديث" /> : null}

      {chapters.length === 0 ? (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              endIcon={<OpenInNewOutlinedIcon />}
              onClick={() => window.open("/chapters", "_blank", "noopener")}
            >
              إدارة الأبواب
            </Button>
          }
        >
          لا توجد أبواب بعد. يجب إضافة باب واحد على الأقل قبل حفظ الحديث. فُتحت
          الإدارة في نافذة جديدة للحفاظ على هذا النموذج.
        </Alert>
      ) : null}

      <Paper sx={{ p: { xs: 2, md: 2.5 }, mb: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 2 }}>
          بيانات الحديث
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: {
              xs: "1fr",
              md: "140px minmax(0, 2fr) minmax(0, 1fr)",
            },
            gap: 2,
          }}
        >
          <TextField
            label="رقم الحديث"
            required
            value={draft.number}
            onChange={(event) => updateField("number", event.target.value)}
            inputProps={{ inputMode: "numeric" }}
          />
          <TextField
            select
            label="الباب"
            required
            value={draft.chapterId}
            onChange={(event) => updateField("chapterId", event.target.value)}
            helperText="رقم الحديث فريد، ويُحفظ الترتيب داخل الباب كما هو."
          >
            {chapters.map((chapter) => (
              <MenuItem key={chapter.id} value={chapter.id}>
                {chapter.number}. {chapter.name}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="حالة المراجعة"
            value={draft.status}
            onChange={(event) =>
              updateField("status", event.target.value as HadithStatus)
            }
            helperText="التحقق هنا بنيوي فقط، وليس حكمًا على صحة الحديث."
          >
            {HADITH_STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {HADITH_STATUS_LABELS[status]}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="علاقة المتن بالنبي ﷺ"
            value={draft.propheticRelation}
            onChange={(event) =>
              updateField(
                "propheticRelation",
                event.target.value as HadithDraft["propheticRelation"],
              )
            }
            helperText="حدد العلاقة صراحة؛ لا تُستنتج من النص أو أسماء الرواة."
          >
            <MenuItem value="unknown">غير محددة</MenuItem>
            <MenuItem value="statement">قول منسوب مباشرة للنبي ﷺ</MenuItem>
            <MenuItem value="description">وصف النبي ﷺ</MenuItem>
            <MenuItem value="action">فعل أو صفة للنبي ﷺ</MenuItem>
            <MenuItem value="other">لا يتعلق بالنبي مباشرة</MenuItem>
          </TextField>
          <TextField
            label="طبعة المصدر"
            value={draft.sourceEdition}
            onChange={(event) =>
              updateField("sourceEdition", event.target.value)
            }
            sx={{ gridColumn: { md: "1 / 3" } }}
          />
          <TextField
            label="رقم الصفحة"
            value={draft.sourcePage}
            onChange={(event) => updateField("sourcePage", event.target.value)}
            inputProps={{ inputMode: "numeric" }}
          />
        </Box>

        <Stack spacing={2} sx={{ mt: 3 }}>
          <TextField
            label="نص الحديث"
            value={draft.text}
            onChange={(event) => updateField("text", event.target.value)}
            multiline
            minRows={5}
            placeholder="أدخل نص الحديث كما ورد في المصدر…"
          />
          <TextField
            label="نص الإسناد الأصلي (كما ورد)"
            value={draft.originalIsnadText}
            onChange={(event) =>
              updateField("originalIsnadText", event.target.value)
            }
            multiline
            minRows={3}
            placeholder="مثال: حدثنا قتيبة عن مالك عن أبي الزناد عن الأعرج عن أبي هريرة…"
            helperText="يُحفظ النص الأصلي مستقلًا عن التمثيل المنظم للسلسلة."
          />
        </Stack>
      </Paper>

      <IsnadBuilder
        paths={draft.isnads}
        narrators={allNarrators}
        hadiths={hadithsQuery.data ?? []}
        currentHadithId={id}
        onChange={(paths) => {
          setDraft((current) =>
            current ? { ...current, isnads: paths } : current,
          );
          setDirty(true);
        }}
        onNarratorCreated={handleNarratorCreated}
      />

      <Paper sx={{ p: { xs: 2, md: 2.5 }, mt: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 1.5 }}>
          ملاحظات الحديث
        </Typography>
        <TextField
          fullWidth
          value={draft.notes}
          onChange={(event) => updateField("notes", event.target.value)}
          multiline
          minRows={3}
          placeholder="ملاحظات تحريرية أو مراجعات بشرية…"
          helperText="لا تُستخدم هذه الملاحظات لاستنتاج صحة الحديث أو تصنيفه تلقائيًا."
        />
      </Paper>

      <Paper
        sx={{
          position: "sticky",
          bottom: 16,
          zIndex: 20,
          mt: 3,
          p: 2,
          border: "1px solid",
          borderColor: "divider",
          boxShadow: "0 8px 28px rgba(32, 45, 40, 0.12)",
        }}
      >
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.25}
          justifyContent="flex-end"
          alignItems={{ xs: "stretch", sm: "center" }}
        >
          <Button
            startIcon={<CloseOutlinedIcon />}
            onClick={() =>
              navigate(isEdit && id ? `/hadiths/${id}` : "/hadiths")
            }
            disabled={saving}
          >
            إلغاء
          </Button>
          <Divider
            orientation="vertical"
            flexItem
            sx={{ display: { xs: "none", sm: "block" } }}
          />
          <Button
            variant="outlined"
            onClick={() => void handleSave("new")}
            disabled={saving}
            startIcon={<AddIcon />}
          >
            {savingAction === "new" ? "جارٍ الحفظ…" : "حفظ وإضافة حديث جديد"}
          </Button>
          <Button
            variant="outlined"
            onClick={() => void handleSave("next")}
            disabled={saving}
            startIcon={<AddIcon />}
          >
            {savingAction === "next"
              ? "جارٍ الحفظ…"
              : "حفظ وإضافة الحديث التالي"}
          </Button>
          <Button
            variant="contained"
            onClick={() => void handleSave("return")}
            disabled={saving}
            startIcon={<SaveOutlinedIcon />}
          >
            {savingAction === "return" ? "جارٍ الحفظ…" : "حفظ والعودة"}
          </Button>
        </Stack>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 1, textAlign: "left" }}
        >
          «حفظ وإضافة الحديث التالي» يزيد الرقم ويحتفظ بالباب المحدد؛ وإن كان
          الحديث التالي محفوظًا فسيُفتح للتعديل.
        </Typography>
      </Paper>

      <ConfirmDialog
        open={blocker.state === "blocked"}
        title="تغييرات غير محفوظة"
        description="لديك تغييرات في الحديث أو الأسانيد لم تُحفظ. هل تريد مغادرة الصفحة دون حفظ؟"
        confirmLabel="مغادرة دون حفظ"
        confirmColor="warning"
        onConfirm={() => blocker.proceed?.()}
        onClose={() => blocker.reset?.()}
      />
    </>
  );
}
