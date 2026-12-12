import { Alert, Button } from '@mantine/core';
import { CircleAlert, TriangleAlert } from 'lucide-react';
import { useId, type ReactNode } from 'react';

export type FixAction = { label: string; onClick: () => void };

/**
 * Error state: red alert with a plain-language message, how to fix it and an optional one-click fix.
 * Pair it with `useFieldError` so the input gets a red border, aria-invalid and aria-describedby.
 */
export function ToolError({ id, message, hint, fix, live }: {
  id?: string;
  message: ReactNode;
  hint?: ReactNode;
  fix?: FixAction;
  /** true while converting as you type: announce politely instead of interrupting. */
  live?: boolean;
}) {
  return <Alert id={id} className="error tool-feedback" color="red" role={live ? 'status' : 'alert'}
    icon={<CircleAlert size={18} aria-hidden="true" />}>
    <span className="tool-feedback-message">{message}</span>
    {hint && <span className="tool-feedback-hint">{hint}</span>}
    {fix && <Button type="button" size="compact-sm" variant="default" className="tool-feedback-fix"
      onClick={fix.onClick}>{fix.label}</Button>}
  </Alert>;
}

/** Warning about a result. Only render it once there is a result to warn about. */
export function ToolWarning({ id, children }: { id?: string; children: ReactNode }) {
  return <Alert id={id} className="tool-feedback tool-warning" color="yellow" role="status"
    icon={<TriangleAlert size={18} aria-hidden="true" />}>
    {children}
  </Alert>;
}

/** Props for a Mantine input that is in the error state described by a ToolError with the returned id. */
export function useFieldError(hasError: boolean, describedBy?: string) {
  const id = useId();
  const ids = [describedBy, hasError ? id : undefined].filter(Boolean).join(' ');
  return {
    errorId: id,
    inputProps: {
      error: hasError,
      // Left out when empty so a field's own description (such as an example hint) keeps its link.
      ...(ids ? { 'aria-describedby': ids } : {}),
    },
  };
}
