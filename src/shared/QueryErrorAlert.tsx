import { Alert, Button } from '@mui/material';

interface QueryErrorAlertProps {
  message: string;
  onRetry: () => void;
  retrying: boolean;
}

/** Inline error with a Retry button (CLAUDE.md: errors get an inline retry). */
export function QueryErrorAlert({ message, onRetry, retrying }: QueryErrorAlertProps) {
  return (
    <Alert
      severity="error"
      action={
        <Button color="inherit" size="small" onClick={onRetry} disabled={retrying}>
          Retry
        </Button>
      }
    >
      {message}
    </Alert>
  );
}
