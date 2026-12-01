import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import {
  GENERATIONS,
  GENERATION_LABELS,
  type Generation,
  type Narrator,
} from "@shamail/shared";
import { useRequiredWrites } from "../data/context";
import { ErrorAlert } from "./ErrorAlert";

interface QuickNarratorDialogProps {
  open: boolean;
  initialName?: string;
  onClose: () => void;
  onCreated: (narrator: Narrator) => void;
}

export function QuickNarratorDialog({
  open,
  initialName = "",
  onClose,
  onCreated,
}: QuickNarratorDialogProps) {
  const writes = useRequiredWrites();
  const [name, setName] = useState(initialName);
  const [fullName, setFullName] = useState("");
  const [generation, setGeneration] = useState<Generation>("unknown");
  const [tabaqa, setTabaqa] = useState("");
  const [deathYear, setDeathYear] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (open) {
      setName(initialName);
      setFullName("");
      setGeneration("unknown");
      setTabaqa("");
      setDeathYear("");
      setError(null);
    }
  }, [open, initialName]);

  const handleSave = async () => {
    if (!name.trim()) {
      setError(new Error("اسم الراوي مطلوب."));
      return;
    }

    const tabaqaNumber = tabaqa.trim() ? Number(tabaqa) : null;
    if (tabaqaNumber !== null && (!Number.isInteger(tabaqaNumber) || tabaqaNumber < 1)) {
      setError(new Error("الطبقة يجب أن تكون عددًا صحيحًا موجبًا."));
      return;
    }
    const death = deathYear.trim() ? Number(deathYear) : null;
    if (death !== null && !Number.isInteger(death)) {
      setError(new Error("سنة الوفاة يجب أن تكون عددًا صحيحًا بالسنوات الهجرية."));
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const narrator = await writes.createNarrator({
        name: name.trim(),
        fullName: fullName.trim(),
        generation,
        tabaqa: tabaqaNumber,
        deathYear: death,
      });
      onCreated(narrator);
      onClose();
    } catch (createError) {
      setError(createError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>إضافة راوٍ جديد</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            سيُضاف هذا الراوي إلى ملف الرواة ثم يُدرج مباشرة في موضعك المحدد داخل
            السلسلة. لا تُملأ البيانات التاريخية تلقائيًا.
          </Typography>
          {error ? <ErrorAlert error={error} title="تعذر إضافة الراوي" /> : null}
          <TextField
            label="الاسم"
            required
            value={name}
            onChange={(event) => setName(event.target.value)}
            autoFocus
          />
          <TextField
            label="الاسم الكامل / النسب"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
          />
          <Stack direction={{ xs: "column", sm: "row" }} spacing={2}>
            <TextField
              select
              label="الطبقة (الجيل)"
              value={generation}
              onChange={(event) => setGeneration(event.target.value as Generation)}
              sx={{ minWidth: 170 }}
            >
              {GENERATIONS.map((item) => (
                <MenuItem key={item} value={item}>
                  {GENERATION_LABELS[item]}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="طبقة المحدثين"
              value={tabaqa}
              onChange={(event) => setTabaqa(event.target.value)}
              inputProps={{ inputMode: "numeric" }}
              sx={{ width: 150 }}
            />
            <TextField
              label="سنة الوفاة (هجرية)"
              value={deathYear}
              onChange={(event) => setDeathYear(event.target.value)}
              inputProps={{ inputMode: "numeric" }}
              sx={{ width: 180 }}
            />
          </Stack>
          <Typography variant="caption" color="text.secondary">
            يمكنك استكمال الترجمة والمراجع لاحقًا من صفحة الراوي.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={saving}>
          إلغاء
        </Button>
        <Button variant="contained" onClick={handleSave} disabled={saving}>
          {saving ? "جارٍ الإضافة…" : "إضافة وإدراج"}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
