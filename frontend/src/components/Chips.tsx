import { Chip } from "@mui/material";
import {
  GENERATION_LABELS,
  HADITH_STATUS_LABELS,
  ISNAD_TERMINATION_LABELS,
  type Generation,
  type HadithStatus,
  type IsnadTermination,
} from "@shamail/shared";

const statusColors: Record<
  HadithStatus,
  "default" | "warning" | "success"
> = {
  draft: "default",
  reviewed: "warning",
  verified: "success",
};

export function StatusChip({ status }: { status: HadithStatus }) {
  return (
    <Chip
      label={HADITH_STATUS_LABELS[status]}
      color={statusColors[status]}
      size="small"
      variant={status === "draft" ? "outlined" : "filled"}
    />
  );
}

const generationColors: Record<
  Generation,
  "default" | "primary" | "secondary" | "info"
> = {
  companion: "primary",
  tabii: "info",
  tabi_al_tabii: "secondary",
  later: "default",
  unknown: "default",
};

export function GenerationChip({ generation }: { generation: Generation }) {
  return (
    <Chip
      label={GENERATION_LABELS[generation]}
      color={generationColors[generation]}
      size="small"
      variant={generation === "unknown" ? "outlined" : "filled"}
    />
  );
}

const terminationColors: Record<
  IsnadTermination,
  "default" | "primary" | "secondary" | "info"
> = {
  prophet: "primary",
  companion: "info",
  successor: "secondary",
  other: "default",
  unknown: "default",
};

export function TerminationChip({
  termination,
}: {
  termination: IsnadTermination;
}) {
  return (
    <Chip
      label={ISNAD_TERMINATION_LABELS[termination]}
      color={terminationColors[termination]}
      size="small"
      variant={termination === "unknown" ? "outlined" : "filled"}
    />
  );
}
