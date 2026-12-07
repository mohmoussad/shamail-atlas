import {
  Alert,
  AlertTitle,
  Box,
  Button,
  List,
  ListItem,
  ListItemText,
} from "@mui/material";
import { getErrorIssues, getErrorMessage } from "../data/errors";

interface ErrorAlertProps {
  error: unknown;
  onRetry?: () => void;
  title?: string;
}

export function ErrorAlert({
  error,
  onRetry,
  title = "تعذر إكمال العملية",
}: ErrorAlertProps) {
  const issues = getErrorIssues(error);
  return (
    <Alert
      severity="error"
      sx={{ mb: 2 }}
      action={
        onRetry ? (
          <Button color="inherit" size="small" onClick={onRetry}>
            إعادة المحاولة
          </Button>
        ) : undefined
      }
    >
      <AlertTitle>{title}</AlertTitle>
      {getErrorMessage(error)}
      {issues.length > 0 ? (
        <Box sx={{ mt: 1 }}>
          <List dense disablePadding>
            {issues.slice(0, 6).map((issue, index) => (
              <ListItem
                key={`${issue.code}-${index}`}
                disableGutters
                sx={{ py: 0 }}
              >
                <ListItemText
                  primary={issue.message}
                  secondary={issue.path}
                  primaryTypographyProps={{ variant: "body2" }}
                  secondaryTypographyProps={{ variant: "caption" }}
                />
              </ListItem>
            ))}
          </List>
        </Box>
      ) : null}
    </Alert>
  );
}
