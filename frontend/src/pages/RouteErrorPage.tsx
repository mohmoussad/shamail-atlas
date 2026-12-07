import { useNavigate, useRouteError } from "react-router-dom";
import { Box, Button, Paper, Typography } from "@mui/material";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutline";

export function RouteErrorPage() {
  const error = useRouteError();
  const navigate = useNavigate();
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "حدث خطأ غير متوقع أثناء عرض الصفحة.";

  return (
    <Box
      sx={{ minHeight: "100vh", display: "grid", placeItems: "center", p: 3 }}
    >
      <Paper sx={{ p: 4, maxWidth: 620 }}>
        <ErrorOutlineIcon color="error" sx={{ fontSize: 48, mb: 1 }} />
        <Typography variant="h5" sx={{ mb: 1 }}>
          تعذر عرض الصفحة
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          {message}
        </Typography>
        <Button variant="contained" onClick={() => navigate("/")}>
          العودة إلى لوحة التحكم
        </Button>
      </Paper>
    </Box>
  );
}
