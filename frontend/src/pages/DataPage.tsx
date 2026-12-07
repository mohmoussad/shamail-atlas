import { useRef, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  IconButton,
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
import DownloadOutlinedIcon from "@mui/icons-material/DownloadOutlined";
import UploadFileOutlinedIcon from "@mui/icons-material/UploadFileOutlined";
import BackupOutlinedIcon from "@mui/icons-material/BackupOutlined";
import RestoreOutlinedIcon from "@mui/icons-material/RestoreOutlined";
import StorageOutlinedIcon from "@mui/icons-material/StorageOutlined";
import { useBackups } from "../data/hooks";
import { useRequiredWrites } from "../data/context";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { PageHeader } from "../components/PageHeader";
import { ErrorAlert } from "../components/ErrorAlert";
import { LoadingState } from "../components/LoadingState";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Notification } from "../components/Notification";
import { formatDateTime, formatFileSize } from "../utils/format";
import type {
  BackupInfo,
  Dataset,
  ImportValidationResult,
  ValidationIssue,
} from "@shamail/shared";

type ExportTarget = "all" | "narrators" | "chapters" | "hadiths";

interface ImportPreview {
  fileName: string;
  payload: unknown;
  result: ImportValidationResult;
}

export function DataPage() {
  useDocumentTitle("النسخ والبيانات");
  const writes = useRequiredWrites();
  const backupsQuery = useBackups();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [exporting, setExporting] = useState<ExportTarget | null>(null);
  const [backupCreating, setBackupCreating] = useState(false);
  const [actionError, setActionError] = useState<unknown>(null);
  const [notification, setNotification] = useState("");
  const [notificationSeverity, setNotificationSeverity] = useState<
    "success" | "error" | "info"
  >("success");

  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<unknown>(null);
  const [validating, setValidating] = useState(false);

  const [restoreTarget, setRestoreTarget] = useState<BackupInfo | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<unknown>(null);

  const notify = (
    message: string,
    severity: "success" | "error" | "info" = "success",
  ) => {
    setNotification(message);
    setNotificationSeverity(severity);
  };

  const handleExport = async (target: ExportTarget) => {
    setExporting(target);
    setActionError(null);
    try {
      const fileName = await writes.exportData(target);
      notify(`تم تنزيل ملف التصدير: ${fileName}`);
    } catch (error) {
      setActionError(error);
    } finally {
      setExporting(null);
    }
  };

  const handleBackup = async () => {
    setBackupCreating(true);
    setActionError(null);
    try {
      const result = await writes.createBackup();
      notify(`تم إنشاء نسخة احتياطية: ${result.file}`);
      backupsQuery.reload();
    } catch (error) {
      setActionError(error);
    } finally {
      setBackupCreating(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setValidating(true);
    setActionError(null);
    setImportError(null);
    setConfirmed(false);
    try {
      const text = await file.text();
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error(
          "الملف ليس JSON صالحًا. تأكد من اختيار ملف تصدير أو نسخة احتياطية.",
        );
      }
      const result = await writes.validateImport(parsed);
      setPreview({ fileName: file.name, payload: parsed, result });
      setPreviewOpen(true);
    } catch (error) {
      setActionError(error);
    } finally {
      setValidating(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleImport = async () => {
    if (!preview) return;
    setImporting(true);
    setImportError(null);
    try {
      const result = await writes.importDataset(preview.payload as Dataset);
      setPreviewOpen(false);
      setPreview(null);
      setConfirmed(false);
      backupsQuery.reload();
      notify(
        `تم الاستيراد بنجاح. أُنشئت نسخة احتياطية قبل الاستبدال: ${result.backupFile}`,
      );
    } catch (error) {
      setImportError(error);
    } finally {
      setImporting(false);
    }
  };

  const handleRestore = async () => {
    if (!restoreTarget) return;
    setRestoring(true);
    setRestoreError(null);
    try {
      const result = await writes.restoreBackup(restoreTarget.file);
      setRestoreTarget(null);
      backupsQuery.reload();
      notify(
        `تمت استعادة النسخة ${result.restoredFrom}. أُنشئت نسخة أمان قبل الاستعادة: ${result.backupFile}`,
      );
    } catch (error) {
      setRestoreError(error);
    } finally {
      setRestoring(false);
    }
  };

  return (
    <>
      <PageHeader
        title="النسخ والبيانات"
        subtitle="حماية البيانات المحلية: التصدير، النسخ الاحتياطية، والاستيراد الكامل مع معاينة وتحقق."
      />

      {actionError ? <ErrorAlert error={actionError} /> : null}

      <Alert severity="info" icon={<StorageOutlinedIcon />} sx={{ mb: 3 }}>
        تُحفظ البيانات المصدرية في ملفات <code>data/source/narrators.json</code>{" "}
        و<code>data/source/chapters.json</code> و
        <code>data/source/hadiths.json</code>، وتُشتق منها ملفات{" "}
        <code>data/generated/</code> بأمر <code>npm run generate:data</code>.
        النسخ الاحتياطية تُحفظ في مجلد <code>backups/</code> منفصلًا عن ملفات
        البيانات الرئيسية. ملفات المصدر والمولّدة متتبعة في Git، أما النسخ
        المؤقتة والاحتياطية فمستثناة.
      </Alert>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
          gap: 3,
          alignItems: "start",
        }}
      >
        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 0.5 }}>
            تصدير البيانات
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            نزّل نسخة JSON كاملة أو مجموعة واحدة. الملف المصدَّر يمكن استيراده
            لاحقًا أو حفظه خارج المشروع.
          </Typography>
          <Stack spacing={1.25}>
            <Button
              variant="contained"
              startIcon={<DownloadOutlinedIcon />}
              onClick={() => void handleExport("all")}
              disabled={exporting !== null}
            >
              {exporting === "all" ? "جارٍ التصدير…" : "تصدير كل البيانات"}
            </Button>
            <Stack direction={{ xs: "column", sm: "row" }} spacing={1.25}>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<DownloadOutlinedIcon />}
                onClick={() => void handleExport("narrators")}
                disabled={exporting !== null}
              >
                الرواة
              </Button>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<DownloadOutlinedIcon />}
                onClick={() => void handleExport("chapters")}
                disabled={exporting !== null}
              >
                الأبواب
              </Button>
              <Button
                fullWidth
                variant="outlined"
                startIcon={<DownloadOutlinedIcon />}
                onClick={() => void handleExport("hadiths")}
                disabled={exporting !== null}
              >
                الأحاديث
              </Button>
            </Stack>
          </Stack>
        </Paper>

        <Paper sx={{ p: 2.5 }}>
          <Typography variant="h6" sx={{ mb: 0.5 }}>
            النسخ الاحتياطية
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            تُنشأ نسخة مؤرخة من البيانات الحالية في مجلد backups. تُنشأ نسخة
            تلقائيًا أيضًا قبل كل استيراد أو استعادة.
          </Typography>
          <Button
            variant="contained"
            color="secondary"
            startIcon={<BackupOutlinedIcon />}
            onClick={() => void handleBackup()}
            disabled={backupCreating}
          >
            {backupCreating ? "جارٍ إنشاء النسخة…" : "إنشاء نسخة احتياطية الآن"}
          </Button>
        </Paper>
      </Box>

      <Paper sx={{ mt: 3, overflow: "hidden" }}>
        <Box
          sx={{
            px: 2.5,
            py: 2,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 2,
            flexWrap: "wrap",
          }}
        >
          <Box>
            <Typography variant="h6">النسخ المحلية المتاحة</Typography>
            <Typography variant="caption" color="text.secondary">
              يمكن استعادة أي نسخة بعد تأكيد صريح. الاستعادة تُنشئ نسخة أمان من
              البيانات الحالية أولًا.
            </Typography>
          </Box>
          <Button size="small" onClick={backupsQuery.reload}>
            تحديث القائمة
          </Button>
        </Box>
        <Divider />
        {backupsQuery.loading && !backupsQuery.data ? (
          <LoadingState label="جارٍ تحميل النسخ الاحتياطية…" />
        ) : backupsQuery.error ? (
          <Box sx={{ p: 2 }}>
            <ErrorAlert
              error={backupsQuery.error}
              onRetry={backupsQuery.reload}
            />
          </Box>
        ) : (backupsQuery.data?.length ?? 0) === 0 ? (
          <Box sx={{ p: 4, textAlign: "center", color: "text.secondary" }}>
            <Typography variant="body2">لا توجد نسخ احتياطية بعد.</Typography>
          </Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>الملف</TableCell>
                  <TableCell>تاريخ الإنشاء</TableCell>
                  <TableCell>الحجم</TableCell>
                  <TableCell align="left">إجراء</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {backupsQuery.data?.map((backup) => (
                  <TableRow key={backup.file} hover>
                    <TableCell>
                      <Typography
                        variant="body2"
                        sx={{
                          direction: "ltr",
                          textAlign: "right",
                          fontFamily: "monospace",
                        }}
                      >
                        {backup.file}
                      </Typography>
                    </TableCell>
                    <TableCell>{formatDateTime(backup.createdAt)}</TableCell>
                    <TableCell>{formatFileSize(backup.size)}</TableCell>
                    <TableCell align="left">
                      <Tooltip title="استعادة هذه النسخة">
                        <IconButton
                          size="small"
                          color="primary"
                          onClick={() => {
                            setRestoreError(null);
                            setRestoreTarget(backup);
                          }}
                          aria-label="استعادة النسخة الاحتياطية"
                        >
                          <RestoreOutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Paper>

      <Paper sx={{ mt: 3, p: 2.5 }}>
        <Typography variant="h6" sx={{ mb: 0.5 }}>
          استيراد ملف بيانات
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          اختر ملف تصدير كاملًا أو نسخة احتياطية. سيُتحقق من الملف كاملًا وتُعرض
          معاينة قبل أي استبدال. لا يمكن أن يترك الاستيراد الفاشل بيانات جزئية.
        </Typography>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          alignItems={{ sm: "center" }}
        >
          <Button
            variant="contained"
            component="label"
            startIcon={<UploadFileOutlinedIcon />}
            disabled={validating}
          >
            {validating ? "جارٍ التحقق…" : "اختيار ملف واستعراض المعاينة"}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(event) =>
                void handleFileSelected(event.target.files?.[0])
              }
            />
          </Button>
          <Typography variant="caption" color="text.secondary">
            JSON فقط · حجم مناسب للبيانات المحلية
          </Typography>
        </Stack>
      </Paper>

      <Dialog
        open={previewOpen}
        onClose={importing ? undefined : () => setPreviewOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>معاينة الاستيراد</DialogTitle>
        <DialogContent>
          {preview ? (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Chip
                label={preview.fileName}
                variant="outlined"
                sx={{ alignSelf: "flex-start", direction: "ltr" }}
              />
              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr 1fr", sm: "repeat(4, 1fr)" },
                  gap: 1.5,
                }}
              >
                <SummaryBox
                  label="الرواة"
                  value={preview.result.summary.narrators}
                />
                <SummaryBox
                  label="الأبواب"
                  value={preview.result.summary.chapters}
                />
                <SummaryBox
                  label="الأحاديث"
                  value={preview.result.summary.hadiths}
                />
                <SummaryBox
                  label="طرق الإسناد"
                  value={preview.result.summary.isnads}
                />
              </Box>

              {preview.result.valid ? (
                <Alert severity="success">
                  الملف صالح بنيويًا وجميع المراجع موجودة. هذا لا يعني التحقق
                  العلمي من محتواه.
                </Alert>
              ) : (
                <Alert severity="error">
                  لا يمكن الاستيراد. أصلح الأخطاء التالية في الملف أولًا.
                  <IssueList issues={preview.result.errors} />
                </Alert>
              )}

              {preview.result.warnings.length > 0 ? (
                <Alert severity="warning">
                  ملاحظات وتنبيهات:
                  <IssueList issues={preview.result.warnings} />
                </Alert>
              ) : null}

              <Alert severity="warning">
                الاستيراد سيستبدل كل الأحاديث والرواة والأبواب الحالية. ستُنشأ
                نسخة احتياطية تلقائيًا قبل الاستبدال.
              </Alert>

              <FormControlLabel
                control={
                  <Checkbox
                    checked={confirmed}
                    onChange={(event) => setConfirmed(event.target.checked)}
                  />
                }
                label="أفهم أن هذا سيستبدل البيانات الحالية بالكامل، وأريد المتابعة."
              />

              {importError ? (
                <ErrorAlert error={importError} title="فشل الاستيراد" />
              ) : null}
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPreviewOpen(false)} disabled={importing}>
            إلغاء
          </Button>
          <Button
            variant="contained"
            color="error"
            onClick={() => void handleImport()}
            disabled={importing || !confirmed || !preview?.result.valid}
          >
            {importing ? "جارٍ الاستيراد…" : "استيراد واستبدال البيانات"}
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(restoreTarget)}
        title="استعادة نسخة احتياطية"
        description={
          restoreTarget
            ? `سيتم استبدال البيانات الحالية بمحتوى النسخة «${restoreTarget.file}» المؤرخة في ${formatDateTime(restoreTarget.createdAt)}. ستُنشأ نسخة أمان من البيانات الحالية قبل الاستعادة.`
            : undefined
        }
        confirmLabel="استعادة النسخة"
        confirmColor="warning"
        loading={restoring}
        onConfirm={() => void handleRestore()}
        onClose={() => {
          setRestoreTarget(null);
          setRestoreError(null);
        }}
      >
        {restoreError ? (
          <ErrorAlert error={restoreError} title="تعذرت الاستعادة" />
        ) : null}
      </ConfirmDialog>

      <Notification
        open={Boolean(notification)}
        message={notification}
        severity={notificationSeverity}
        onClose={() => setNotification("")}
      />
    </>
  );
}

function SummaryBox({ label, value }: { label: string; value: number }) {
  return (
    <Paper variant="outlined" sx={{ p: 1.5, textAlign: "center" }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="h5">{value}</Typography>
    </Paper>
  );
}

function IssueList({ issues }: { issues: ValidationIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <List dense sx={{ mt: 1 }}>
      {issues.slice(0, 25).map((issue, index) => (
        <ListItem key={`${issue.code}-${index}`} sx={{ py: 0.25 }}>
          <ListItemText
            primary={issue.message}
            secondary={issue.path}
            primaryTypographyProps={{ variant: "body2" }}
            secondaryTypographyProps={{
              variant: "caption",
              sx: { direction: "ltr" },
            }}
          />
        </ListItem>
      ))}
      {issues.length > 25 ? (
        <ListItem sx={{ py: 0.25 }}>
          <ListItemText
            primary={`… و${issues.length - 25} ملاحظة أخرى`}
            primaryTypographyProps={{ variant: "caption" }}
          />
        </ListItem>
      ) : null}
    </List>
  );
}
