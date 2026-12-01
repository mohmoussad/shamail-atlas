import { Box, CircularProgress, Typography } from "@mui/material";

export function LoadingState({ label = "جارٍ التحميل…" }: { label?: string }) {
  return (
    <Box
      sx={{
        display: "grid",
        placeItems: "center",
        gap: 2,
        py: 8,
        color: "text.secondary",
      }}
    >
      <CircularProgress size={32} />
      <Typography variant="body2">{label}</Typography>
    </Box>
  );
}
