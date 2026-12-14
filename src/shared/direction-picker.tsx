import { Button, Select } from '@mantine/core';
import { ArrowLeftRight } from 'lucide-react';

/**
 * From · swap · To row for converters. The swap button sits in its own fixed column, level with the
 * two fields, and the row stacks (From, ⇅, To) when its container is narrow. Layout lives in
 * `.direction-picker` in style.css, so every converter gets the same row.
 */
export function DirectionPicker<T extends string>({ from, to, options, fromLabel, toLabel, swapLabel, onChange, onSwap }: {
  from: T;
  to: T;
  options: { value: T; label: string }[];
  fromLabel: string;
  toLabel: string;
  swapLabel: string;
  onChange: (from: T, to: T) => void;
  /** Defaults to exchanging From and To. */
  onSwap?: () => void;
}) {
  return <div className="direction-picker">
    <div className="direction-picker-grid">
      <Select className="direction-picker-from" label={fromLabel} value={from} data={options} allowDeselect={false}
        onChange={(value) => { if (value) onChange(value as T, to); }} />
      <Button type="button" variant="default" className="direction-picker-swap" aria-label={swapLabel} title={swapLabel}
        onClick={() => (onSwap ? onSwap() : onChange(to, from))}>
        <ArrowLeftRight size={18} aria-hidden="true" />
      </Button>
      <Select className="direction-picker-to" label={toLabel} value={to} data={options} allowDeselect={false}
        onChange={(value) => { if (value) onChange(from, value as T); }} />
    </div>
  </div>;
}
