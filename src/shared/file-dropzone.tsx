import { ActionIcon, Button } from '@mantine/core';
import { FileText, Upload, X } from 'lucide-react';
import { useId, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import { formatBytes } from '../app/history/format.ts';
import { useLocale, useT } from '../i18n/context.tsx';

/**
 * Full-width file picker: the whole dashed area opens the file dialog (click, Enter or Space)
 * and accepts one dropped file. Once a file is chosen it becomes a card with the file's name,
 * size, Change and Remove. Files never leave the browser; this only hands the File to the tool.
 */
export function FileDropzone({ label, hint, file, disabled = false, accept, onChange, onInvalidDrop }: {
  label: string;
  /** Small text under the title, for example the size limit. */
  hint?: string;
  file: File | undefined;
  disabled?: boolean;
  accept?: string;
  onChange: (file: File | null) => void;
  /** A drop of several files or a folder. */
  onInvalidDrop: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const active = dragging && !disabled;

  function browse() { if (!disabled) input.current?.click(); }

  const dropProps = {
    onDragOver(event: DragEvent) {
      if (!event.dataTransfer.types.includes('Files')) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = disabled ? 'none' : 'copy';
      setDragging(!disabled);
    },
    onDragLeave(event: DragEvent) {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false);
    },
    onDrop(event: DragEvent) {
      setDragging(false);
      const { files, items, types } = event.dataTransfer;
      if (!types.includes('Files')) return;
      event.preventDefault();
      if (disabled) return;
      if (files.length !== 1 || items[0]?.webkitGetAsEntry?.()?.isDirectory) {
        onInvalidDrop();
        return;
      }
      onChange(files[0]);
    },
  };

  return <div className="file-dropzone-field">
    <div id={id + '-label'} className="file-dropzone-label">{label}</div>
    <input ref={input} type="file" hidden accept={accept} disabled={disabled} aria-labelledby={id + '-label'}
      onChange={(event) => {
        const next = event.currentTarget.files?.[0];
        // Reset so choosing the same file again still reports a change.
        event.currentTarget.value = '';
        if (next) onChange(next);
      }} />
    {file
      ? <div className="file-dropzone file-dropzone-card" data-dragging={active || undefined} data-disabled={disabled || undefined}
        role="group" aria-labelledby={id + '-label'} {...dropProps}>
        <FileText className="file-dropzone-card-icon" size={28} aria-hidden="true" />
        <div className="file-dropzone-meta">
          <span className="file-dropzone-name" title={file.name}>{file.name}</span>
          <span className="file-dropzone-size">{formatBytes(file.size, locale)}</span>
        </div>
        <Button type="button" variant="default" size="sm" disabled={disabled} onClick={browse}>{t('common.changeFile')}</Button>
        <ActionIcon type="button" variant="subtle" size="lg" disabled={disabled}
          aria-label={t('common.removeFile', { name: file.name })} title={t('common.removeFile', { name: file.name })}
          onClick={() => onChange(null)}>
          <X size={18} aria-hidden="true" />
        </ActionIcon>
      </div>
      : <div className="file-dropzone file-dropzone-empty" data-dragging={active || undefined} data-disabled={disabled || undefined}
        role="button" tabIndex={disabled ? -1 : 0} aria-disabled={disabled || undefined}
        aria-labelledby={id + '-label'} aria-describedby={id + '-title' + (hint ? ' ' + id + '-hint' : '')}
        onClick={browse}
        onKeyDown={(event: KeyboardEvent) => {
          if (event.key !== 'Enter' && event.key !== ' ') return;
          event.preventDefault();
          browse();
        }}
        {...dropProps}>
        <Upload className="file-dropzone-icon" size={32} aria-hidden="true" />
        <span id={id + '-title'} className="file-dropzone-title">{active ? t('common.dropNow') : t('common.dropFile')}</span>
        {hint && <span id={id + '-hint'} className="file-dropzone-hint">{hint}</span>}
      </div>}
  </div>;
}
