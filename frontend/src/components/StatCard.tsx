import type { ReactNode } from "react";
import { Box, Paper, Typography } from "@mui/material";

interface StatCardProps {
  label: string;
  value: number | string;
  icon: ReactNode;
  tone?: "primary" | "secondary" | "success" | "warning" | "info";
  hint?: string;
}

const tones = {
  primary: { background: "rgba(17, 92, 76, 0.1)", color: "#115c4c" },
  secondary: { background: "rgba(168, 118, 52, 0.12)", color: "#8a6028" },
  success: { background: "rgba(46, 125, 91, 0.12)", color: "#2e7d5b" },
  warning: { background: "rgba(178, 106, 27, 0.12)", color: "#9a5b16" },
  info: { background: "rgba(59, 109, 140, 0.12)", color: "#35647f" },
} as const;

export function StatCard({
  label,
  value,
  icon,
  tone = "primary",
  hint,
}: StatCardProps) {
  return (
    <Paper sx={{ p: 2.5, height: "100%" }}>
      <Box
        sx={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 1,
        }}
      >
        <Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            {label}
          </Typography>
          <Typography variant="h3" sx={{ lineHeight: 1.2, fontWeight: 700 }}>
            {value}
          </Typography>
          {hint ? (
            <Typography variant="caption" color="text.secondary">
              {hint}
            </Typography>
          ) : null}
        </Box>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2.5,
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
            ...tones[tone],
          }}
        >
          {icon}
        </Box>
      </Box>
    </Paper>
  );
}
