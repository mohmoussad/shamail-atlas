import { Box, Paper, Stack, Typography } from "@mui/material";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function MethodologyPage() {
  useDocumentTitle("منهجية الخريطة");
  return (
    <Stack spacing={3} sx={{ maxWidth: 900, mx: "auto", py: { xs: 2, md: 5 } }}>
      <Box>
        <Typography variant="h3" component="h1">
          منهجية خريطة الأسانيد
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          تعريف بطريقة إدخال الأسانيد وتمثيلها، وما يمكن أن تفيده الخريطة في تتبّع طرق الرواية.
        </Typography>
      </Box>
      <Paper sx={{ p: { xs: 2.5, md: 4 } }}>
        <Typography variant="h5">إعداد الأسانيد</Typography>
        <Typography sx={{ mt: 1 }}>
          أُدخلت نصوص الأحاديث وأسانيدها وأسماء رواتها يدويًا من المواد المعتمدة في المشروع.
          وحُفظ كل إسناد بترتيب رواته، ثم حُوّلت هذه البيانات إلى خريطة تُظهر تعاقبهم وتعدّد الطرق المسجلة للحديث.
        </Typography>
      </Paper>
      <Paper sx={{ p: { xs: 2.5, md: 4 } }}>
        <Typography variant="h5">قراءة الخريطة</Typography>
        <Typography sx={{ mt: 1 }}>
          تجمع الخريطة الرواة الذين يردون في الأسانيد المدخلة، وتصل بينهم بحسب ترتيب الرواية في كل طريق.
          ويمكن استعراض الشبكة كاملة أو البحث عن راوٍ أو حديث، ثم إبراز الأسانيد المتعلقة بنتيجة البحث لتيسير تتبّعها ومقارنتها.
        </Typography>
      </Paper>
      <Paper sx={{ p: { xs: 2.5, md: 4 } }}>
        <Typography variant="h5">حدود الاستفادة</Typography>
        <Typography sx={{ mt: 1 }}>
          هذا المشروع جهد فردي لطالب علم، وإحصاءاته تصف ما أُدخل فيه فحسب؛ فلا يُعدّ مصدرًا رسميًا معتمدًا،
          ولا يُستند إليه وحده في تصحيح حديث أو تضعيفه أو الحكم على راوٍ. ويجب الرجوع إلى كتب السنة المعتمدة وكلام أهل العلم المختصين.
        </Typography>
      </Paper>
    </Stack>
  );
}
