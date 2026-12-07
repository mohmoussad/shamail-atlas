import type { ReactNode } from "react";
import { Box, Button, Stack, Typography } from "@mui/material";

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <Box
      sx={{
        border: "1px dashed",
        borderColor: "divider",
        borderRadius: 3,
        py: 7,
        px: 3,
        display: "grid",
        placeItems: "center",
        textAlign: "center",
        bgcolor: "rgba(255, 253, 249, 0.55)",
      }}
    >
      <Stack spacing={1.5} alignItems="center">
        {icon ? (
          <Box sx={{ color: "text.secondary", fontSize: 42 }}>{icon}</Box>
        ) : null}
        <Typography variant="h6">{title}</Typography>
        {description ? (
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ maxWidth: 520 }}
          >
            {description}
          </Typography>
        ) : null}
        {actionLabel && onAction ? (
          <Button variant="contained" onClick={onAction} sx={{ mt: 1 }}>
            {actionLabel}
          </Button>
        ) : null}
      </Stack>
    </Box>
  );
}
