import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Box,
  Button,
  Divider,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import CloseOutlinedIcon from "@mui/icons-material/CloseOutlined";
import {
  GENERATIONS,
  GENERATION_LABELS,
  type Generation,
  type Narrator,
  type NarratorInput,
} from "@shamail/shared";
import { useNarrator } from "../data/hooks";
import { useRequiredWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useUnsavedChanges } from "../hooks/useUnsavedChanges";
import { PageHeader } from "../components/PageHeader";
import { LoadingState } from "../components/LoadingState";
import { ErrorAlert } from "../components/ErrorAlert";
import { ConfirmDialog } from "../components/ConfirmDialog";

interface NarratorFormState {
  name: string;
  fullName: string;
  aliases: string;
  generation: Generation;
  tabaqa: string;
  birthYear: string;
  deathYear: string;
  birthPlace: string;
  residence: string;
  biography: string;
  references: string;
  notes: string;
}

const emptyForm: NarratorFormState = {
  name: "",
  fullName: "",
  aliases: "",
  generation: "unknown",
  tabaqa: "",
  birthYear: "",
  deathYear: "",
  birthPlace: "",
  residence: "",
  biography: "",
  references: "",
  notes: "",
};

function formFromNarrator(narrator: Narrator): NarratorFormState {
  return {
    name: narrator.name,
    fullName: narrator.fullName ?? "",
    aliases: (narrator.aliases ?? []).join("، "),
    generation: narrator.generation ?? "unknown",
    tabaqa: narrator.tabaqa?.toString() ?? "",
    birthYear: narrator.birthYear?.toString() ?? "",
    deathYear: narrator.deathYear?.toString() ?? "",
    birthPlace: narrator.birthPlace ?? "",
    residence: (narrator.residence ?? []).join("، "),
    biography: narrator.biography ?? "",
    references: (narrator.references ?? []).join("\n"),
    notes: narrator.notes ?? "",
  };
}

function splitList(value: string): string[] {
  return value
    .split(/[،,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function parseYear(value: string, label: string): number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (!/^-?\d+$/.test(trimmed)) {
    throw new Error(`${label} يجب أن يكون عدد سنوات هجرية صحيحًا.`);
  }
  return Number(trimmed);
}

export function NarratorFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEdit = Boolean(id);
  useDocumentTitle(isEdit ? "تعديل راوٍ" : "إضافة راوٍ");
  const navigate = useNavigate();
  const writes = useRequiredWrites();
  const narratorQuery = useNarrator(isEdit ? (id ?? null) : null);

  const [form, setForm] = useState<NarratorFormState>(emptyForm);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [initializedId, setInitializedId] = useState<string>("");
  const initializedRef = useRef("");

  const { blocker, bypassNextNavigation } = useUnsavedChanges(dirty);

  useEffect(() => {
    if (
      isEdit &&
      narratorQuery.data &&
      initializedRef.current !== narratorQuery.data.id
    ) {
      initializedRef.current = narratorQuery.data.id;
      setInitializedId(narratorQuery.data.id);
      setForm(formFromNarrator(narratorQuery.data));
      setDirty(false);
    }
  }, [isEdit, narratorQuery.data]);

  const update = <K extends keyof NarratorFormState>(
    key: K,
    value: NarratorFormState[K],
  ) => {
    setForm((current) => ({ ...current, [key]: value }));
    setDirty(true);
  };

  const handleSave = async () => {
    setError(null);
    if (!form.name.trim()) {
      setError(new Error("اسم الراوي مطلوب."));
      return;
    }

    let tabaqa: number | null;
    let birthYear: number | null;
    let deathYear: number | null;
    try {
      tabaqa = form.tabaqa.trim() ? Number(form.tabaqa) : null;
      if (tabaqa !== null && (!Number.isInteger(tabaqa) || tabaqa < 1)) {
        throw new Error("الطبقة يجب أن تكون رقمًا صحيحًا موجبًا.");
      }
      birthYear = parseYear(form.birthYear, "سنة الميلاد الهجرية");
      deathYear = parseYear(form.deathYear, "سنة الوفاة الهجرية");
    } catch (validationError) {
      setError(validationError);
      return;
    }

    const payload: NarratorInput = {
      name: form.name.trim(),
      fullName: form.fullName.trim(),
      aliases: splitList(form.aliases),
      generation: form.generation,
      tabaqa,
      birthYear,
      deathYear,
      birthPlace: form.birthPlace.trim() || null,
      residence: splitList(form.residence),
      biography: form.biography,
      references: form.references
        .split("\n")
        .map((item) => item.trim())
        .filter(Boolean),
      notes: form.notes,
    };

    setSaving(true);
    try {
      const saved =
        isEdit && id
          ? await writes.updateNarrator(id, payload)
          : await writes.createNarrator(payload);
      setDirty(false);
      bypassNextNavigation();
      navigate(`/narrators/${saved.id}`);
    } catch (saveError) {
      setError(saveError);
    } finally {
      setSaving(false);
    }
  };

  if (isEdit && narratorQuery.loading && !narratorQuery.data) {
    return <LoadingState label="جارٍ تحميل بيانات الراوي…" />;
  }

  if (isEdit && narratorQuery.error) {
    return (
      <>
        <PageHeader title="تعديل راوٍ" />
        <ErrorAlert
          error={narratorQuery.error}
          onRetry={narratorQuery.reload}
        />
      </>
    );
  }

  if (isEdit && initializedId !== id) {
    return <LoadingState label="جارٍ تجهيز النموذج…" />;
  }

  return (
    <>
      <PageHeader
        title={isEdit ? "تعديل بيانات الراوي" : "إضافة راوٍ جديد"}
        subtitle="الهوية مستقلة عن الاسم. اترك الحقول غير المؤكدة فارغة بدل تخمينها."
      />

      <Paper
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}
        sx={{ p: { xs: 2, md: 3 } }}
      >
        <Stack spacing={3}>
          {error ? <ErrorAlert error={error} title="تعذر حفظ الراوي" /> : null}

          <Box>
            <Typography variant="h6" sx={{ mb: 0.5 }}>
              البيانات الأساسية
            </Typography>
            <Typography variant="caption" color="text.secondary">
              الاسم مطلوب. الأسماء البديلة مفصولة بفاصلة، وتُستخدم في البحث
              والتنبيهات فقط.
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                gap: 2,
                mt: 2,
              }}
            >
              <TextField
                label="الاسم"
                required
                value={form.name}
                onChange={(event) => update("name", event.target.value)}
                autoFocus
              />
              <TextField
                label="الاسم الكامل / النسب"
                value={form.fullName}
                onChange={(event) => update("fullName", event.target.value)}
              />
              <TextField
                label="الأسماء البديلة والكنى"
                value={form.aliases}
                onChange={(event) => update("aliases", event.target.value)}
                helperText="مثال: أبو هريرة، أبو زرعة — افصل بينها بفاصلة"
                sx={{ gridColumn: { sm: "1 / -1" } }}
              />
              <TextField
                select
                label="الطبقة (الجيل)"
                value={form.generation}
                onChange={(event) =>
                  update("generation", event.target.value as Generation)
                }
              >
                {GENERATIONS.map((generation) => (
                  <MenuItem key={generation} value={generation}>
                    {GENERATION_LABELS[generation]}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="الطبقة عند المحدثين (رقم)"
                value={form.tabaqa}
                onChange={(event) => update("tabaqa", event.target.value)}
                helperText="مفهوم منفصل عن جيل الراوي. اتركه فارغًا إن لم يكن محددًا."
                inputProps={{ inputMode: "numeric" }}
              />
            </Box>
          </Box>

          <Divider />

          <Box>
            <Typography variant="h6" sx={{ mb: 0.5 }}>
              البيانات التاريخية
            </Typography>
            <Typography variant="caption" color="text.secondary">
              جميع السنوات هجرية. لا تُملأ تلقائيًا من موضع الراوي في الإسناد.
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                gap: 2,
                mt: 2,
              }}
            >
              <TextField
                label="سنة الميلاد (هجرية)"
                value={form.birthYear}
                onChange={(event) => update("birthYear", event.target.value)}
                inputProps={{ inputMode: "numeric" }}
              />
              <TextField
                label="سنة الوفاة (هجرية)"
                value={form.deathYear}
                onChange={(event) => update("deathYear", event.target.value)}
                inputProps={{ inputMode: "numeric" }}
              />
              <TextField
                label="مكان الميلاد"
                value={form.birthPlace}
                onChange={(event) => update("birthPlace", event.target.value)}
              />
              <TextField
                label="أماكن الإقامة"
                value={form.residence}
                onChange={(event) => update("residence", event.target.value)}
                helperText="افصل بين الأماكن بفاصلة"
              />
            </Box>
          </Box>

          <Divider />

          <Box>
            <Typography variant="h6" sx={{ mb: 2 }}>
              التوثيق والملاحظات
            </Typography>
            <Stack spacing={2}>
              <TextField
                label="ترجمة موجزة"
                value={form.biography}
                onChange={(event) => update("biography", event.target.value)}
                multiline
                minRows={4}
              />
              <TextField
                label="المراجع"
                value={form.references}
                onChange={(event) => update("references", event.target.value)}
                multiline
                minRows={2}
                helperText="مرجع واحد في كل سطر"
              />
              <TextField
                label="ملاحظات"
                value={form.notes}
                onChange={(event) => update("notes", event.target.value)}
                multiline
                minRows={2}
              />
            </Stack>
          </Box>
        </Stack>

        <Divider sx={{ my: 3 }} />
        <Stack direction="row" spacing={1.5} justifyContent="flex-end">
          <Button
            startIcon={<CloseOutlinedIcon />}
            onClick={() =>
              navigate(isEdit && id ? `/narrators/${id}` : "/narrators")
            }
            disabled={saving}
          >
            إلغاء
          </Button>
          <Button
            type="submit"
            variant="contained"
            startIcon={<SaveOutlinedIcon />}
            disabled={saving}
          >
            {saving ? "جارٍ الحفظ…" : "حفظ الراوي"}
          </Button>
        </Stack>
      </Paper>

      <ConfirmDialog
        open={blocker.state === "blocked"}
        title="تغييرات غير محفوظة"
        description="لديك تغييرات في نموذج الراوي لم تُحفظ. هل تريد مغادرة الصفحة دون حفظ؟"
        confirmLabel="مغادرة دون حفظ"
        confirmColor="warning"
        onConfirm={() => blocker.proceed?.()}
        onClose={() => blocker.reset?.()}
      />
    </>
  );
}
