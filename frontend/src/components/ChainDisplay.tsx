import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Chip,
  Link,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from "@mui/material";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import type { Narrator } from "@shamail/shared";
import { GenerationChip } from "./Chips";

interface ChainDisplayProps {
  narratorIds: string[];
  narrators: Narrator[];
  reversed?: boolean;
  linkNarrators?: boolean;
}

export function ChainDisplay({
  narratorIds,
  narrators,
  reversed = false,
  linkNarrators = true,
}: ChainDisplayProps) {
  const byId = new Map(narrators.map((narrator) => [narrator.id, narrator]));
  const entries = narratorIds.map((id, index) => ({ id, index }));
  const ordered = reversed ? [...entries].reverse() : entries;
  const counts = new Map<string, number>();
  narratorIds.forEach((id) => counts.set(id, (counts.get(id) ?? 0) + 1));

  if (narratorIds.length === 0) {
    return (
      <Paper
        variant="outlined"
        sx={{ p: 2, textAlign: "center", color: "text.secondary" }}
      >
        <Typography variant="body2">
          هذا الطريق لا يحتوي على رواة بعد.
        </Typography>
      </Paper>
    );
  }

  return (
    <Stack spacing={0} alignItems="stretch">
      {ordered.map((entry, displayIndex) => {
        const narrator = byId.get(entry.id);
        const repeated = (counts.get(entry.id) ?? 0) > 1;
        return (
          <Box key={`${entry.id}-${entry.index}`}>
            {displayIndex > 0 ? (
              <Box sx={{ display: "grid", placeItems: "center", py: 0.5 }}>
                <ArrowDownwardIcon
                  fontSize="small"
                  sx={{ color: "text.disabled", transform: "rotate(0deg)" }}
                />
              </Box>
            ) : null}
            <Paper
              variant="outlined"
              sx={{
                p: 1.5,
                display: "flex",
                alignItems: "center",
                gap: 1.5,
                flexWrap: "wrap",
                borderColor: repeated ? "warning.main" : "divider",
                bgcolor: repeated
                  ? "rgba(178, 106, 27, 0.04)"
                  : "background.paper",
              }}
            >
              <Tooltip title="الموضع في الترتيب المخزن (من المترجم إلى صاحب الأصل)">
                <Chip
                  label={`الموضع ${entry.index + 1}`}
                  size="small"
                  variant="outlined"
                  sx={{ minWidth: 88 }}
                />
              </Tooltip>
              <Box sx={{ flex: 1, minWidth: 160 }}>
                {narrator && linkNarrators ? (
                  <Link
                    component={RouterLink}
                    to={`/narrators/${narrator.id}`}
                    underline="hover"
                    color="text.primary"
                    sx={{ fontWeight: 700 }}
                  >
                    {narrator.name}
                  </Link>
                ) : (
                  <Typography component="span" sx={{ fontWeight: 700 }}>
                    {narrator?.name ?? `راوٍ غير معروف (${entry.id})`}
                  </Typography>
                )}
                {narrator?.fullName ? (
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    display="block"
                  >
                    {narrator.fullName}
                  </Typography>
                ) : null}
              </Box>
              {narrator ? (
                <GenerationChip generation={narrator.generation} />
              ) : null}
              {repeated ? (
                <Chip
                  label="متكرر في السلسلة"
                  color="warning"
                  size="small"
                  variant="outlined"
                />
              ) : null}
            </Paper>
          </Box>
        );
      })}
    </Stack>
  );
}
