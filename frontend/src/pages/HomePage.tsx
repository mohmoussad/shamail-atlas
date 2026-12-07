import { Box, Button, Paper, Stack, Typography } from "@mui/material";
import AccountTreeOutlinedIcon from "@mui/icons-material/AccountTreeOutlined";
import ArrowBackOutlinedIcon from "@mui/icons-material/ArrowBackOutlined";
import MenuBookOutlinedIcon from "@mui/icons-material/MenuBookOutlined";
import PeopleOutlineIcon from "@mui/icons-material/PeopleOutline";
import { Link as RouterLink } from "react-router-dom";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

const contents = [
  {
    icon: <AccountTreeOutlinedIcon />,
    title: "خريطة الأسانيد",
    text: "تتبّع مسارات الرواية عبر طبقات الرواة، بدءًا من الإمام الترمذي وصولًا إلى النبي ﷺ.",
  },
  {
    icon: <PeopleOutlineIcon />,
    title: "الرواة",
    text: "تعرّف على رواة الشمائل، وطبقاتهم، وصلاتهم، ومدى ورودهم في أسانيد الكتاب.",
  },
  {
    icon: <MenuBookOutlinedIcon />,
    title: "الأحاديث",
    text: "تصفّح أحاديث الكتاب مرتبة على أبوابها، واطّلع على أسانيد كل حديث وطرقه المختلفة.",
  },
];

export function HomePage() {
  useDocumentTitle();
  return (
    <Stack
      spacing={4}
      sx={{ maxWidth: 1120, mx: "auto", py: { xs: 3, md: 6 } }}
    >
      <Box sx={{ maxWidth: 850 }}>
        <Typography sx={{ color: "secondary.dark", fontWeight: 700, mb: 1 }}>
          أطلس الشمائل
        </Typography>
        <Typography
          component="h1"
          sx={{
            fontSize: { xs: "2.2rem", md: "3.5rem" },
            fontWeight: 800,
            lineHeight: 1.35,
            color: "primary.dark",
          }}
        >
          من روى الشمائل المحمدية؟ وكيف وصلت إلينا؟
        </Typography>
        <Typography
          sx={{
            fontSize: { xs: "1rem", md: "1.2rem" },
            lineHeight: 2,
            color: "text.secondary",
            mt: 2,
          }}
        >
          رحلة في أسانيد كتاب الشمائل المحمدية للإمام الترمذي، نستكشف فيها
          رواته، ونتأمل ما بينها من اشتراك وتفرّع، من خلال خرائط تفاعلية
          وإحصاءات مستمدة من أسانيد الكتاب.
        </Typography>
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1.5}
          sx={{ mt: 4, alignItems: "flex-start" }}
        >
          <Button
            component={RouterLink}
            to="/graph"
            variant="contained"
            size="large"
            endIcon={<ArrowBackOutlinedIcon />}
          >
            استكشف خريطة الأسانيد
          </Button>
          <Button
            component={RouterLink}
            to="/methodology"
            variant="outlined"
            size="large"
          >
            عن المشروع
          </Button>
        </Stack>
      </Box>

      <Box component="section" aria-labelledby="contents-title">
        <Typography id="contents-title" variant="h4" sx={{ mb: 2 }}>
          ماذا تجد هنا؟
        </Typography>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
            gap: 2,
          }}
        >
          {contents.map((item) => (
            <Paper
              key={item.title}
              sx={{
                p: 3,
                border: "1px solid",
                borderColor: "divider",
                borderRadius: 3,
              }}
            >
              <Box sx={{ color: "primary.main", mb: 1 }}>{item.icon}</Box>
              <Typography variant="h6">{item.title}</Typography>
              <Typography color="text.secondary" sx={{ mt: 1 }}>
                {item.text}
              </Typography>
            </Paper>
          ))}
        </Box>
      </Box>
    </Stack>
  );
}
