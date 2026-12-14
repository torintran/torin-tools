import { Button } from '@mantine/core';
import { Lightbulb } from 'lucide-react';
import { useT } from '../i18n/context.tsx';

/** "Load example": the one way a tool that starts empty fills in sample data. Goes in `ToolActions` children. */
export function ExampleButton({ onClick, label, disabled }: { onClick: () => void; label?: string; disabled?: boolean }) {
  const t = useT();
  return <Button type="button" variant="default" disabled={disabled}
    leftSection={<Lightbulb size={16} aria-hidden="true" />} onClick={onClick}>
    {label ?? t('common.loadExample')}
  </Button>;
}
