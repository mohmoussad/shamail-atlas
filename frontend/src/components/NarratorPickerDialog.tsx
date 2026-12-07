import { useMemo, useState } from "react";
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import PersonAddAltOutlinedIcon from "@mui/icons-material/PersonAddAltOutlined";
import { matchesArabicQuery, type Narrator } from "@shamail/shared";
import { GenerationChip } from "./Chips";

interface NarratorPickerDialogProps {
  open: boolean;
  title?: string;
  narrators: Narrator[];
  onSelect: (narrator: Narrator) => void;
  onCreateNew: (searchText: string) => void;
  onClose: () => void;
}

export function NarratorPickerDialog({
  open,
  title = "اختيار راوٍ",
  narrators,
  onSelect,
  onCreateNew,
  onClose,
}: NarratorPickerDialogProps) {
  const [input, setInput] = useState("");

  const options = useMemo(() => {
    const query = input.trim();
    const filtered = query
      ? narrators.filter(
          (narrator) =>
            matchesArabicQuery(narrator.name, query) ||
            matchesArabicQuery(narrator.fullName, query) ||
            narrator.aliases.some((alias) => matchesArabicQuery(alias, query)),
        )
      : narrators;
    return [...filtered]
      .sort((a, b) => a.name.localeCompare(b.name, "ar"))
      .slice(0, 80);
  }, [input, narrators]);

  const handleClose = () => {
    setInput("");
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography variant="body2" color="text.secondary">
            ابحث عن راوٍ موجود بالاسم أو الكنى. يمكنك إنشاء راوٍ جديد دون مغادرة
            الصفحة.
          </Typography>
          <Autocomplete
            openOnFocus
            autoHighlight
            options={options}
            inputValue={input}
            onInputChange={(_event, value) => setInput(value)}
            onChange={(_event, value) => {
              if (value) {
                onSelect(value);
                setInput("");
              }
            }}
            getOptionLabel={(option) => option.name}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            renderOption={(props, option) => (
              <Box component="li" {...props} key={option.id}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {option.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {option.fullName || "لم يُسجل اسم كامل"}
                    {option.deathYear !== null
                      ? ` · ت ${option.deathYear} هـ`
                      : ""}
                  </Typography>
                </Box>
                <GenerationChip generation={option.generation} />
              </Box>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label="بحث عن راوٍ"
                placeholder="اكتب اسم الراوي أو كنيته…"
                autoFocus
              />
            )}
            noOptionsText="لا يوجد راوٍ مطابق — يمكنك إنشاء راوٍ جديد"
          />
          <Box
            sx={{
              p: 2,
              border: "1px dashed",
              borderColor: "divider",
              borderRadius: 2,
              display: "flex",
              gap: 1.5,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <PersonAddAltOutlinedIcon color="primary" />
            <Box sx={{ flex: 1, minWidth: 160 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                لم تجد الراوي؟
              </Typography>
              <Typography variant="caption" color="text.secondary">
                أنشئ هوية جديدة الآن
                {input.trim() ? ` بالاسم «${input.trim()}»` : ""}.
              </Typography>
            </Box>
            <Button
              variant="outlined"
              onClick={() => onCreateNew(input.trim())}
            >
              إضافة راوٍ جديد
            </Button>
          </Box>
          <Chip
            label={`عدد الرواة المتاحين: ${narrators.length}`}
            size="small"
            variant="outlined"
            sx={{ alignSelf: "flex-start" }}
          />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose}>إغلاق</Button>
      </DialogActions>
    </Dialog>
  );
}
