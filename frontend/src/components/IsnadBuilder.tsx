import { useMemo, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import ContentCopyOutlinedIcon from "@mui/icons-material/ContentCopyOutlined";
import DeleteOutlineIcon from "@mui/icons-material/DeleteOutline";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";
import SwapVertOutlinedIcon from "@mui/icons-material/SwapVertOutlined";
import {
  ISNAD_TERMINATIONS,
  ISNAD_TERMINATION_LABELS,
  type Hadith,
  type IsnadTermination,
  type Narrator,
} from "@shamail/shared";
import {
  createEmptyIsnad,
  newKey,
  type DraftIsnad,
} from "../types/hadithDraft";
import { GenerationChip, TerminationChip } from "./Chips";
import { ConfirmDialog } from "./ConfirmDialog";
import { EmptyState } from "./EmptyState";
import { NarratorPickerDialog } from "./NarratorPickerDialog";
import { QuickNarratorDialog } from "./QuickNarratorDialog";
import { chainLabel } from "../utils/format";

interface IsnadBuilderProps {
  paths: DraftIsnad[];
  narrators: Narrator[];
  hadiths: Hadith[];
  currentHadithId?: string;
  onChange: (paths: DraftIsnad[]) => void;
  onNarratorCreated: (narrator: Narrator) => void;
}

interface InsertTarget {
  pathKey: string;
  displayIndex: number;
}

export function IsnadBuilder({
  paths,
  narrators,
  hadiths,
  currentHadithId,
  onChange,
  onNarratorCreated,
}: IsnadBuilderProps) {
  const [reversed, setReversed] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<InsertTarget | null>(null);
  const [quickCreate, setQuickCreate] = useState<
    (InsertTarget & { initialName: string }) | null
  >(null);
  const [deleteTarget, setDeleteTarget] = useState<DraftIsnad | null>(null);
  const [copyOpen, setCopyOpen] = useState(false);
  const [dragState, setDragState] = useState<{
    pathKey: string;
    displayIndex: number;
  } | null>(null);

  const narratorById = useMemo(
    () => new Map(narrators.map((narrator) => [narrator.id, narrator])),
    [narrators],
  );

  const updatePath = (
    key: string,
    updater: (path: DraftIsnad) => DraftIsnad,
  ) => {
    onChange(paths.map((path) => (path.key === key ? updater(path) : path)));
  };

  const displayEntries = (path: DraftIsnad) => {
    const entries = path.narrators.map((id, index) => ({ id, index }));
    return reversed ? [...entries].reverse() : entries;
  };

  const insertAtDisplay = (
    path: DraftIsnad,
    displayIndex: number,
    narratorId: string,
  ) => {
    const display = displayEntries(path).map((entry) => entry.id);
    display.splice(displayIndex, 0, narratorId);
    return reversed ? display.reverse() : display;
  };

  const reorderDisplay = (path: DraftIsnad, from: number, to: number) => {
    if (from === to) return path.narrators;
    const display = displayEntries(path).map((entry) => entry.id);
    const [moved] = display.splice(from, 1);
    display.splice(to, 0, moved);
    return reversed ? display.reverse() : display;
  };

  const handleNarratorSelected = (narrator: Narrator) => {
    if (!pickerTarget) return;
    const target = pickerTarget;
    updatePath(target.pathKey, (path) => ({
      ...path,
      narrators: insertAtDisplay(path, target.displayIndex, narrator.id),
    }));
    setPickerTarget(null);
  };

  const handleQuickCreate = (narrator: Narrator) => {
    if (quickCreate) {
      updatePath(quickCreate.pathKey, (path) => ({
        ...path,
        narrators: insertAtDisplay(path, quickCreate.displayIndex, narrator.id),
      }));
    }
    onNarratorCreated(narrator);
    setQuickCreate(null);
  };

  const addPath = () => {
    onChange([...paths, createEmptyIsnad()]);
  };

  const duplicatePath = (path: DraftIsnad) => {
    const duplicated: DraftIsnad = {
      key: newKey(),
      narrators: [...path.narrators],
      notes: path.notes,
      termination: path.termination,
    };
    const index = paths.findIndex((item) => item.key === path.key);
    const next = [...paths];
    next.splice(index + 1, 0, duplicated);
    onChange(next);
  };

  const copyIsnad = (source: DraftIsnad) => {
    onChange([
      ...paths,
      {
        key: newKey(),
        narrators: [...source.narrators],
        notes: source.notes,
        termination: source.termination,
      },
    ]);
  };

  const confirmDeletePath = () => {
    if (!deleteTarget) return;
    onChange(paths.filter((path) => path.key !== deleteTarget.key));
    setDeleteTarget(null);
  };

  return (
    <Paper sx={{ p: { xs: 1.5, md: 2.5 } }}>
      <Stack
        direction={{ xs: "column", lg: "row" }}
        justifyContent="space-between"
        gap={1.5}
        sx={{ mb: 2 }}
      >
        <Box>
          <Typography variant="h6">طرق الإسناد</Typography>
          <Typography variant="caption" color="text.secondary">
            الترتيب المخزن يبدأ من المترجم (الموضع ١) وينتهي عند صاحب الأصل. عكس
            العرض لا يغيّر البيانات المحفوظة.
          </Typography>
        </Box>
        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          alignItems="center"
        >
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
                <Typography variant="body2">عكس العرض</Typography>
              </Stack>
            }
            sx={{ ml: 0 }}
          />
          <Button
            variant="outlined"
            size="small"
            startIcon={<ContentCopyOutlinedIcon />}
            onClick={() => setCopyOpen(true)}
            disabled={
              hadiths.filter((hadith) => hadith.id !== currentHadithId)
                .length === 0
            }
          >
            نسخ إسناد من حديث
          </Button>
          <Button
            variant="contained"
            size="small"
            startIcon={<AddIcon />}
            onClick={addPath}
          >
            إضافة طريق
          </Button>
        </Stack>
      </Stack>

      <Box
        sx={{
          mb: 2,
          px: 1.5,
          py: 1,
          bgcolor: reversed ? "rgba(59,109,140,0.07)" : "rgba(17,92,76,0.05)",
          borderRadius: 2,
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Typography variant="caption" color="text.secondary">
          {reversed
            ? "العرض الحالي معكوس: يظهر صاحب الأصل أولًا ثم المترجم. المواضع المعروضة تبقى مواضع التخزين الأصلية."
            : "العرض الحالي: المترجم أولًا ثم صاحب الأصل. هذا هو ترتيب التخزين أيضًا."}
        </Typography>
      </Box>

      {paths.length === 0 ? (
        <EmptyState
          title="لا توجد طرق إسناد"
          description="أضف طريقًا واحدًا على الأقل. يمكن حفظ الحديث كمسودة دون رواة، لكن التحقق يتطلب إسنادًا غير فارغ."
          actionLabel="إضافة طريق"
          onAction={addPath}
        />
      ) : (
        <Stack spacing={2.5}>
          {paths.map((path, pathIndex) => {
            const entries = displayEntries(path);
            const duplicates = findDuplicates(path.narrators);

            return (
              <Paper
                key={path.key}
                variant="outlined"
                sx={{ p: { xs: 1.5, md: 2 }, borderColor: "divider" }}
              >
                <Stack
                  direction={{ xs: "column", sm: "row" }}
                  justifyContent="space-between"
                  gap={1}
                  sx={{ mb: 1.5 }}
                >
                  <Stack
                    direction="row"
                    spacing={1}
                    flexWrap="wrap"
                    useFlexGap
                    alignItems="center"
                  >
                    <Chip
                      label={`الطريق ${pathIndex + 1}`}
                      color="primary"
                      size="small"
                    />
                    <Chip
                      label={`${path.narrators.length} راوٍ`}
                      size="small"
                      variant="outlined"
                    />
                    <TerminationChip termination={path.termination} />
                  </Stack>
                  <Stack direction="row" spacing={0.5}>
                    <Tooltip title="تكرار هذا الطريق داخل الحديث">
                      <IconButton
                        size="small"
                        onClick={() => duplicatePath(path)}
                        aria-label="تكرار الطريق"
                      >
                        <ContentCopyOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="حذف هذا الطريق">
                      <IconButton
                        size="small"
                        color="error"
                        onClick={() => setDeleteTarget(path)}
                        aria-label="حذف الطريق"
                      >
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  </Stack>
                </Stack>

                <Box
                  sx={{
                    display: "grid",
                    gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
                    gap: 1.5,
                    mb: 2,
                  }}
                >
                  <TextField
                    select
                    label="انتهاء الإسناد"
                    value={path.termination}
                    onChange={(event) =>
                      updatePath(path.key, (current) => ({
                        ...current,
                        termination: event.target.value as IsnadTermination,
                      }))
                    }
                  >
                    {ISNAD_TERMINATIONS.map((termination) => (
                      <MenuItem key={termination} value={termination}>
                        {ISNAD_TERMINATION_LABELS[termination]}
                      </MenuItem>
                    ))}
                  </TextField>
                  <TextField
                    label="ملاحظات هذا الطريق"
                    value={path.notes}
                    onChange={(event) =>
                      updatePath(path.key, (current) => ({
                        ...current,
                        notes: event.target.value,
                      }))
                    }
                    multiline
                    maxRows={4}
                    minRows={1}
                  />
                </Box>

                {path.narrators.length === 0 ? (
                  <Box
                    sx={{
                      border: "1px dashed",
                      borderColor: "divider",
                      borderRadius: 2,
                      p: 3,
                      textAlign: "center",
                    }}
                  >
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mb: 1.5 }}
                    >
                      هذا الطريق فارغ. أضف أول راوٍ، ويُفضّل البدء بالمترجم.
                    </Typography>
                    <Button
                      variant="outlined"
                      startIcon={<AddIcon />}
                      onClick={() =>
                        setPickerTarget({ pathKey: path.key, displayIndex: 0 })
                      }
                    >
                      إضافة أول راوٍ
                    </Button>
                  </Box>
                ) : (
                  <Stack spacing={0}>
                    {entries.map((entry, displayIndex) => {
                      const narrator = narratorById.get(entry.id);
                      const repeated = duplicates.has(entry.id);
                      const isDragging =
                        dragState?.pathKey === path.key &&
                        dragState.displayIndex === displayIndex;
                      return (
                        <Box key={`${path.key}-${entry.index}-${entry.id}`}>
                          {displayIndex > 0 ? (
                            <Box
                              sx={{
                                display: "flex",
                                alignItems: "center",
                                gap: 1,
                                py: 0.5,
                              }}
                            >
                              <Divider sx={{ flex: 1 }} />
                              <Tooltip title="إدراج راوٍ في هذا الموضع">
                                <IconButton
                                  size="small"
                                  onClick={() =>
                                    setPickerTarget({
                                      pathKey: path.key,
                                      displayIndex,
                                    })
                                  }
                                  aria-label="إدراج راوٍ بين راويين"
                                  sx={{
                                    border: "1px solid",
                                    borderColor: "divider",
                                    bgcolor: "background.paper",
                                    "&:hover": {
                                      bgcolor: "primary.main",
                                      color: "primary.contrastText",
                                    },
                                  }}
                                >
                                  <AddIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Divider sx={{ flex: 1 }} />
                            </Box>
                          ) : (
                            <Box
                              sx={{
                                display: "grid",
                                placeItems: "center",
                                pb: 0.5,
                              }}
                            >
                              <ArrowDownwardIcon
                                fontSize="small"
                                sx={{ color: "text.disabled", opacity: 0.4 }}
                              />
                            </Box>
                          )}

                          <Paper
                            variant="outlined"
                            draggable
                            onDragStart={() =>
                              setDragState({ pathKey: path.key, displayIndex })
                            }
                            onDragOver={(event) => {
                              if (dragState?.pathKey === path.key) {
                                event.preventDefault();
                                event.dataTransfer.dropEffect = "move";
                              }
                            }}
                            onDrop={(event) => {
                              event.preventDefault();
                              if (
                                dragState &&
                                dragState.pathKey === path.key &&
                                dragState.displayIndex !== displayIndex
                              ) {
                                updatePath(path.key, (current) => ({
                                  ...current,
                                  narrators: reorderDisplay(
                                    current,
                                    dragState.displayIndex,
                                    displayIndex,
                                  ),
                                }));
                              }
                              setDragState(null);
                            }}
                            onDragEnd={() => setDragState(null)}
                            sx={{
                              p: 1.25,
                              display: "flex",
                              alignItems: "center",
                              gap: 1,
                              flexWrap: "wrap",
                              cursor: "grab",
                              opacity: isDragging ? 0.45 : 1,
                              borderColor: repeated
                                ? "warning.main"
                                : "divider",
                              bgcolor: repeated
                                ? "rgba(178, 106, 27, 0.045)"
                                : "background.paper",
                              "&:active": { cursor: "grabbing" },
                            }}
                          >
                            <Tooltip title="اسحب لإعادة الترتيب">
                              <DragIndicatorIcon
                                fontSize="small"
                                sx={{ color: "text.disabled" }}
                              />
                            </Tooltip>
                            <Chip
                              label={`الموضع ${entry.index + 1}`}
                              size="small"
                              variant="outlined"
                              sx={{ minWidth: 88 }}
                            />
                            <Box sx={{ flex: 1, minWidth: 150 }}>
                              <Typography
                                variant="body2"
                                sx={{ fontWeight: 700 }}
                              >
                                {narrator?.name ??
                                  `راوٍ غير معروف (${entry.id})`}
                              </Typography>
                              {narrator?.fullName ? (
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  {narrator.fullName}
                                </Typography>
                              ) : null}
                            </Box>
                            {narrator ? (
                              <GenerationChip
                                generation={narrator.generation}
                              />
                            ) : null}
                            {repeated ? (
                              <Chip
                                label="متكرر"
                                size="small"
                                color="warning"
                                variant="outlined"
                              />
                            ) : null}
                            <Tooltip title="تحريك لأعلى في العرض">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={displayIndex === 0}
                                  onClick={() =>
                                    updatePath(path.key, (current) => ({
                                      ...current,
                                      narrators: reorderDisplay(
                                        current,
                                        displayIndex,
                                        displayIndex - 1,
                                      ),
                                    }))
                                  }
                                  aria-label="تحريك لأعلى"
                                >
                                  <ArrowUpwardIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="تحريك لأسفل في العرض">
                              <span>
                                <IconButton
                                  size="small"
                                  disabled={displayIndex === entries.length - 1}
                                  onClick={() =>
                                    updatePath(path.key, (current) => ({
                                      ...current,
                                      narrators: reorderDisplay(
                                        current,
                                        displayIndex,
                                        displayIndex + 1,
                                      ),
                                    }))
                                  }
                                  aria-label="تحريك لأسفل"
                                >
                                  <ArrowDownwardIcon fontSize="small" />
                                </IconButton>
                              </span>
                            </Tooltip>
                            <Tooltip title="إزالة الراوي من الطريق">
                              <IconButton
                                size="small"
                                color="error"
                                onClick={() =>
                                  updatePath(path.key, (current) => ({
                                    ...current,
                                    narrators: current.narrators.filter(
                                      (_id, index) => index !== entry.index,
                                    ),
                                  }))
                                }
                                aria-label="إزالة الراوي"
                              >
                                <DeleteOutlineIcon fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </Paper>

                          {displayIndex < entries.length - 1 ? null : (
                            <Box
                              sx={{
                                display: "grid",
                                placeItems: "center",
                                py: 0.5,
                              }}
                            >
                              <ArrowDownwardIcon
                                fontSize="small"
                                sx={{ color: "text.disabled", opacity: 0.4 }}
                              />
                            </Box>
                          )}
                        </Box>
                      );
                    })}

                    <Button
                      variant="outlined"
                      startIcon={<AddIcon />}
                      onClick={() =>
                        setPickerTarget({
                          pathKey: path.key,
                          displayIndex: entries.length,
                        })
                      }
                      sx={{ alignSelf: "center", mt: 0.5 }}
                    >
                      إضافة راوٍ
                    </Button>
                  </Stack>
                )}

                {duplicates.size > 0 ? (
                  <Alert severity="warning" sx={{ mt: 1.5 }}>
                    تحذير: يتكرر في هذه السلسلة:{" "}
                    {[...duplicates]
                      .map(([id]) => narratorById.get(id)?.name ?? id)
                      .join("، ")}
                    . التكرار مسموح مبدئيًا لكنه يحتاج مراجعة يدوية.
                  </Alert>
                ) : null}
              </Paper>
            );
          })}
        </Stack>
      )}

      <Box sx={{ mt: 2, display: "flex", justifyContent: "flex-start" }}>
        <Button size="small" startIcon={<AddIcon />} onClick={addPath}>
          إضافة طريق آخر
        </Button>
      </Box>

      <NarratorPickerDialog
        open={Boolean(pickerTarget)}
        title="إدراج راوٍ في السلسلة"
        narrators={narrators}
        onSelect={handleNarratorSelected}
        onCreateNew={(searchText) => {
          if (pickerTarget) {
            setQuickCreate({ ...pickerTarget, initialName: searchText });
          }
          setPickerTarget(null);
        }}
        onClose={() => setPickerTarget(null)}
      />

      <QuickNarratorDialog
        open={Boolean(quickCreate)}
        initialName={quickCreate?.initialName ?? ""}
        onClose={() => setQuickCreate(null)}
        onCreated={handleQuickCreate}
      />

      <CopyIsnadDialog
        open={copyOpen}
        hadiths={hadiths.filter((hadith) => hadith.id !== currentHadithId)}
        narrators={narrators}
        onCopy={(isnad) => {
          copyIsnad(isnad);
          setCopyOpen(false);
        }}
        onClose={() => setCopyOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف طريق الإسناد"
        description="سيتم حذف هذا الطريق وجميع رواة السلسلة الخاصة به من هذا الحديث. لن تتأثر سجلات الرواة أنفسهم، ولن تتأثر طرق أخرى."
        confirmLabel="حذف الطريق"
        confirmColor="error"
        onConfirm={confirmDeletePath}
        onClose={() => setDeleteTarget(null)}
      />
    </Paper>
  );
}

function findDuplicates(narratorIds: string[]): Set<string> {
  const counts = new Map<string, number>();
  narratorIds.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));
  return new Set(
    [...counts.entries()].filter(([, count]) => count > 1).map(([id]) => id),
  );
}

interface CopyIsnadDialogProps {
  open: boolean;
  hadiths: Hadith[];
  narrators: Narrator[];
  onCopy: (isnad: DraftIsnad) => void;
  onClose: () => void;
}

function CopyIsnadDialog({
  open,
  hadiths,
  narrators,
  onCopy,
  onClose,
}: CopyIsnadDialogProps) {
  const [selectedHadithId, setSelectedHadithId] = useState("");
  const [search, setSearch] = useState("");

  const selectedHadith =
    hadiths.find((hadith) => hadith.id === selectedHadithId) ?? null;
  const narratorById = useMemo(
    () => new Map(narrators.map((narrator) => [narrator.id, narrator])),
    [narrators],
  );
  const options = useMemo(() => {
    const query = search.trim();
    return [...hadiths]
      .filter(
        (hadith) =>
          !query ||
          String(hadith.number).includes(query) ||
          hadith.text.includes(query),
      )
      .sort((a, b) => a.number - b.number)
      .slice(0, 100);
  }, [hadiths, search]);

  const handleClose = () => {
    setSelectedHadithId("");
    setSearch("");
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="md" fullWidth>
      <DialogTitle>نسخ إسناد من حديث محفوظ</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Alert severity="info">
            سيتم إنشاء طريق جديد مستقل. أي تعديل بعد النسخ لا يؤثر على الحديث
            المصدر.
          </Alert>
          <Autocomplete
            openOnFocus
            options={options}
            inputValue={search}
            onInputChange={(_event, value) => setSearch(value)}
            onChange={(_event, value) => setSelectedHadithId(value?.id ?? "")}
            getOptionLabel={(option) => `حديث ${option.number}`}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            renderOption={(props, option) => (
              <Box component="li" {...props} key={option.id}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    حديث {option.number}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>
                    {option.text.trim() ? option.text.slice(0, 80) : "بدون نص"}
                  </Typography>
                </Box>
              </Box>
            )}
            renderInput={(params) => (
              <TextField
                {...params}
                label="ابحث عن الحديث"
                placeholder="برقم الحديث أو جزء من النص…"
              />
            )}
            noOptionsText="لا توجد أحاديث مطابقة"
          />

          {selectedHadith ? (
            selectedHadith.isnads.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                هذا الحديث لا يحتوي على طرق إسناد.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {selectedHadith.isnads.map((isnad, index) => (
                  <Paper key={isnad.id} variant="outlined" sx={{ p: 1.5 }}>
                    <Stack
                      direction={{ xs: "column", sm: "row" }}
                      justifyContent="space-between"
                      alignItems={{ xs: "stretch", sm: "center" }}
                      gap={1}
                    >
                      <Box sx={{ minWidth: 0 }}>
                        <Stack
                          direction="row"
                          spacing={1}
                          sx={{ mb: 0.5 }}
                          flexWrap="wrap"
                          useFlexGap
                        >
                          <Chip label={`الطريق ${index + 1}`} size="small" />
                          <TerminationChip termination={isnad.termination} />
                        </Stack>
                        <Typography variant="body2" color="text.secondary">
                          {chainLabel(isnad.narrators, narratorById)}
                        </Typography>
                      </Box>
                      <Button
                        variant="outlined"
                        size="small"
                        startIcon={<ContentCopyOutlinedIcon />}
                        onClick={() => {
                          onCopy({
                            key: newKey(),
                            narrators: [...isnad.narrators],
                            notes: isnad.notes,
                            termination: isnad.termination,
                          });
                          setSelectedHadithId("");
                          setSearch("");
                        }}
                      >
                        نسخ هذا الطريق
                      </Button>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            )
          ) : (
            <Typography variant="body2" color="text.secondary">
              اختر حديثًا لعرض طرق إسناده القابلة للنسخ.
            </Typography>
          )}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={handleClose}>إغلاق</Button>
      </DialogActions>
    </Dialog>
  );
}
