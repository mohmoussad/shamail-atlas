import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import ArrowBackOutlinedIcon from "@mui/icons-material/ArrowBackOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import { Link as RouterLink } from "react-router-dom";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const contents = [
  { icon: <AccountTreeOutlinedIcon />, title: "طرق الرواية", text: "خريطة تفاعلية تعرض مسارات الأسانيد المسجلة، وتتيح تتبع طريق كل حديث على حدة." },
  { icon: <PeopleOutlineIcon />, title: "الرواة والعلاقات", text: "صفحات للرواة وصلاتهم المباشرة كما وردت في الأسانيد المجموعة، مع إحصاءات داخل هذه المجموعة." },
  { icon: <MenuBookOutlinedIcon />, title: "الأحاديث والأبواب", text: "نصوص الأحاديث المنشورة، وأبوابها، وطرق إسنادها المرتبة، مع بيانات المصدر حين تكون مدونة." },
];

export function HomePage() {
  useDocumentTitle();
  return <Stack spacing={4} sx={{ maxWidth: 1120, mx: "auto", py: { xs: 3, md: 7 } }}>
    <Box sx={{ maxWidth: 850 }}>
      <Typography sx={{ color: "secondary.dark", fontWeight: 700, mb: 1 }}>أطلس أسانيد الشمائل المحمدية</Typography>
      <Typography component="h1" sx={{ fontSize: { xs: "2.2rem", md: "3.5rem" }, fontWeight: 800, lineHeight: 1.35, color: "primary.dark" }}>
        استكشف أسانيد الشمائل المحمدية
      </Typography>
      <Typography sx={{ fontSize: { xs: "1rem", md: "1.2rem" }, lineHeight: 2, color: "text.secondary", mt: 2 }}>
        موقع يعرض الأحاديث والرواة وطرق انتقال الرواية في خريطة تفاعلية، ليسهّل قراءة الأسانيد ومقارنة المسارات المسجلة لكل حديث.
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5} sx={{ mt: 4, alignItems: "flex-start" }}>
        <Button component={RouterLink} to="/graph" variant="contained" size="large" endIcon={<ArrowBackOutlinedIcon />}>افتح خريطة الأسانيد</Button>
        <Button component={RouterLink} to="/methodology" variant="outlined" size="large">كيف بُنيت الخريطة؟</Button>
      </Stack>
    </Box>

    <Box component="section" aria-labelledby="contents-title">
      <Typography id="contents-title" variant="h4" sx={{ mb: 2 }}>ماذا تجد هنا؟</Typography>
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" }, gap: 2 }}>
        {contents.map((item) => <Paper key={item.title} sx={{ p: 3, border: "1px solid", borderColor: "divider", borderRadius: 3 }}>
          <Box sx={{ color: "primary.main", mb: 1 }}>{item.icon}</Box>
          <Typography variant="h6">{item.title}</Typography>
          <Typography color="text.secondary" sx={{ mt: 1 }}>{item.text}</Typography>
        </Paper>)}
      </Box>
    </Box>

    <Paper component="section" sx={{ p: { xs: 2.5, md: 4 }, bgcolor: "#eaf1eb", borderRadius: 3 }}>
      <Typography variant="h5" sx={{ mb: 1 }}>مصدر المعلومات وحدودها</Typography>
      <Typography color="text.secondary">
        تعتمد المجموعة على إدخال يدوي لأحاديث الشمائل المحمدية وأسانيدها. تُنشر الأحاديث التي اجتازت مراجعة بيانات المشروع فقط؛ وقد لا تُذكر الطبعة أو الصفحة في كل سجل. تمثل الخريطة الروابط المدوّنة في هذه المجموعة، ولا تعني توثيق الحديث أو الحكم على الرواة، ولا تضم جميع طرق الرواية في المصادر.
      </Typography>
    </Paper>
  </Stack>;
}
