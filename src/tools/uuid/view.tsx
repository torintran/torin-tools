import { Button, Paper, Select, Textarea, TextInput } from '@mantine/core';
import { useEffect, useRef, useState } from 'react';
import type { ToolViewProps } from '../../app/tool.ts';
import { useToolHistory } from '../../app/history/react.ts';
import { useToolOptions } from '../../app/url-options.ts';
import { useT } from '../../i18n/context.tsx';
import type { MessageKey } from '../../i18n/messages/en.ts';
import { ToolActions } from '../../shared/tool-actions.tsx';
import { ToolError } from '../../shared/tool-feedback.tsx';
import { ToolNote } from '../../shared/tool-note.tsx';
import { useSampleInput } from '../../shared/use-sample-input.ts';
import { useClipboard } from '../../shared/use-clipboard.ts';
import {
  generateUuids,
  generateUuidsSync,
  MAX_UUID_COUNT,
  type NamespaceId,
  type UuidVersion,
} from './generate.ts';

const versions: UuidVersion[] = ['nil', 'max', 'v1', 'v3', 'v4', 'v5', 'v6', 'v7'];

export default function UuidGenerator({ recordActivity }: ToolViewProps) {
  const t = useT();
  const clipboard = useClipboard();
  const [options, setOption] = useToolOptions({
    version: versions,
    count: (value) => /^\d{1,3}$/.test(value) && Number(value) >= 1 && Number(value) <= MAX_UUID_COUNT,
  }, { version: 'v7', count: '1' });
  const version = options.version as UuidVersion;
  const [count, setCount] = useState(options.count);
  const [namespaceId, setNamespaceId] = useState<NamespaceId>('dns');
  const [customNamespace, setCustomNamespace] = useState('');
  const nameInput = useSampleInput('uuid:name', 'example.com');
  const name = nameInput.value;
  // First view shows UUIDs right away (generated in the browser on first render, never at build time).
  const [output, setOutput] = useState(() => {
    try {
      return generateUuidsSync({ version, count: Number(count), namespaceId, customNamespace, name })?.join('\n') ?? '';
    } catch {
      return '';
    }
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const history = useToolHistory('uuid', {
    restore(entry) {
      const restoredVersion = entry.options?.version;
      if (restoredVersion && (versions as string[]).includes(restoredVersion)) setOption('version', restoredVersion);
      if (entry.options?.count) { setCount(entry.options.count); setOption('count', entry.options.count); }
      const restoredNamespace = entry.extra?.namespace;
      if (restoredNamespace) setNamespaceId(restoredNamespace as NamespaceId);
      if (entry.extra?.customNamespace !== undefined) setCustomNamespace(entry.extra.customNamespace);
      if (entry.extra?.name !== undefined) nameInput.set(entry.extra.name);
      generation.current++;
      setBusy(false);
      setError('');
      clipboard.reset();
      setOutput(entry.output ?? '');
    },
  });
  const needsName = version === 'v3' || version === 'v5';

  // v5 needs async Web Crypto, so it fills in just after the first render.
  useEffect(() => { if (!output) void generate(version, false); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function generate(nextVersion: UuidVersion, record: boolean) {
    const current = ++generation.current;
    setBusy(true);
    setError('');
    clipboard.reset();
    try {
      const values = await generateUuids({
        version: nextVersion,
        count: Number(count),
        namespaceId,
        customNamespace,
        name,
      });
      if (current !== generation.current) return;
      const text = values.join('\n');
      setOutput(text);
      if (record) {
        recordActivity('generate');
        save(nextVersion, text);
      }
    } catch (failure) {
      if (current !== generation.current) return;
      setOutput('');
      setError(failure instanceof Error ? failure.message : t('uuid.failed'));
    } finally {
      if (current === generation.current) setBusy(false);
    }
  }

  /** Keeps a result the user generated or copied (never the one made on arrival unless it is copied). */
  function save(savedVersion: UuidVersion, text: string) {
    if (!text) return;
    const named = savedVersion === 'v3' || savedVersion === 'v5';
    history.commit({
      action: 'generate', output: text, options: { version: savedVersion, count: String(Number(count)) },
      extra: named ? { namespace: namespaceId, ...(namespaceId === 'custom' ? { customNamespace } : {}), name } : undefined,
    });
  }

  function run(event: React.FormEvent) {
    event.preventDefault();
    if (!busy) void generate(version, true);
  }

  return <Paper component="form" className="panel" onSubmit={run} autoComplete="off" noValidate>
    <ToolNote>{t('uuid.scope')}</ToolNote>
    <div className="segmented tool-mode" role="group" aria-label={t('uuid.version')}>
      {versions.map((item) => <Button key={item} type="button" disabled={busy}
        variant={item === version ? 'filled' : 'subtle'} aria-pressed={item === version}
        onClick={() => { setOption('version', item); void generate(item, false); }}>
        {t(('uuid.version.' + item) as MessageKey)}
      </Button>)}
    </div>
    <div className="tool-options">
      <TextInput className="quantity-input" label={t('uuid.quantity', { max: MAX_UUID_COUNT })} type="number"
        inputMode="numeric" min={1} max={MAX_UUID_COUNT} value={count} disabled={busy}
        onChange={(event) => { setCount(event.currentTarget.value); setOption('count', event.currentTarget.value); }} />
      {needsName && <>
        <Select label={t('uuid.namespace')} value={namespaceId} disabled={busy}
          data={[
            { value: 'dns', label: t('uuid.namespace.dns') },
            { value: 'url', label: t('uuid.namespace.url') },
            { value: 'oid', label: t('uuid.namespace.oid') },
            { value: 'x500', label: t('uuid.namespace.x500') },
            { value: 'custom', label: t('uuid.namespace.custom') },
          ]}
          onChange={(value) => { if (value) setNamespaceId(value as NamespaceId); }} />
        {namespaceId === 'custom' && <TextInput label={t('uuid.customNamespace')}
          value={customNamespace} disabled={busy} spellCheck={false}
          placeholder={t('uuid.customNamespacePlaceholder')}
          onChange={(event) => setCustomNamespace(event.currentTarget.value)} />}
        <TextInput label={t('uuid.nameLabel')} value={name} {...nameInput.fieldProps()} disabled={busy} spellCheck={false}
          placeholder={t('uuid.namePlaceholder')}
          onChange={(event) => nameInput.set(event.currentTarget.value)} />
      </>}
    </div>
    {error && <ToolError message={error} />}
    <ToolActions primary={{ label: t('uuid.generate'), busy }} copyValue={busy ? '' : output} clipboard={clipboard} onCopy={() => save(version, output)}
      clearDisabled={busy || (!output && !error)}
      onClear={() => {
        setOutput('');
        setError('');
        clipboard.reset();
      }} />
    <Textarea className="compact-editor" label={t('common.output')} readOnly value={output}
      spellCheck={false} placeholder={t('uuid.outputPlaceholder')} minRows={4} />
  </Paper>;
}
