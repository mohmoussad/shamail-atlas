import { Box, Paper, Stack, Typography } from "@mui/material";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function MethodologyPage() {
  useDocumentTitle("كيف بُنيت الخريطة؟");
  return (
    <Stack spacing={3} sx={{ maxWidth: 900, mx: "auto", py: { xs: 2, md: 5 } }}>
      <Box>
        <Typography variant="h3" component="h1">
          كيف بُنيت خريطة الأسانيد؟
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          شرح مبسط للبيانات وطريقة عرضها.
        </Typography>
      </Box>
      <Paper sx={{ p: { xs: 2.5, md: 4 } }}>
        <Typography variant="h5">من النص إلى المسار</Typography>
        <Typography sx={{ mt: 1 }}>
          تُدخل نصوص الأحاديث والرواة والأبواب وطرق الإسناد يدويًا في ملفات
          بيانات المشروع. يُحفظ كل إسناد كسلسلة مرتبة من جهة المصنّف إلى الراوي
          الأخير، مع نهاية المسار المسجلة. ثم تُولّد منها بيانات الخريطة.
        </Typography>
      </Paper>
      <Paper sx={{ p: { xs: 2.5, md: 4 } }}>
        <Typography variant="h5">قراءة الخريطة</Typography>
        <Typography sx={{ mt: 1 }}>
          تعرض الخريطة انتقال الرواية في الاتجاه المعاكس لترتيب التخزين، من مصدر
          الرواية نحو المصنّف. يمكن استعراض الشبكة كاملة أو اختيار راوٍ أو حديث
          أو باب، وإبراز مسار إسناد بعينه. تجميع الوصلات في الشبكة لا يصنع
          إسنادًا جديدًا؛ ارجع إلى المسار الأصلي عند تتبع حديث محدد.
        </Typography>
      </Paper>
      <Paper sx={{ p: { xs: 2.5, md: 4 } }}>
        <Typography variant="h5">النشر والإحصاءات</Typography>
        <Typography sx={{ mt: 1 }}>
          تظهر في النسخة العامة السجلات المصنفة داخل المشروع «قيد المراجعة» أو
          «تم التحقق»، بينما تُستبعد المسودات. أعداد الأحاديث والمسارات وتكرارات
          الرواة تصف ما أُدخل هنا فقط. حالة المراجعة داخل المشروع ليست حكمًا
          بصحة الحديث أو عدالة الراوي.
        </Typography>
      </Paper>
    </Stack>
  );
}
