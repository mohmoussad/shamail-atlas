import { useNavigate } from "react-router-dom";
import { Box, Button, Typography } from "@mui/material";
import SearchOffOutlinedIcon from "@mui/icons-material/SearchOffOutlined";
import { useDocumentTitle } from "../hooks/useDocumentTitle";

export function NotFoundPage() {
  useDocumentTitle("الصفحة غير موجودة");
  const navigate = useNavigate();
  return (
    <Box
      sx={{
        minHeight: "60vh",
        display: "grid",
        placeItems: "center",
        textAlign: "center",
      }}
    >
      <Box>
        <SearchOffOutlinedIcon
          sx={{ fontSize: 64, color: "text.disabled", mb: 2 }}
        />
        <Typography variant="h4" sx={{ mb: 1 }}>
          الصفحة غير موجودة
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          الرابط الذي طلبته غير متاح داخل التطبيق.
        </Typography>
        <Button variant="contained" onClick={() => navigate("/")}>
          العودة إلى لوحة التحكم
        </Button>
      </Box>
    </Box>
  );
}
