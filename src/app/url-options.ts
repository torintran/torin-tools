import { createContext, useContext, useState } from 'react';
import { currentRoute, replaceRoute, splitRoute } from './router.ts';

export { splitRoute };

/**
 * Shareable tool settings in the URL, e.g. `/uuid/#version=v4&count=10` (`#uuid?version=v4&count=10` in the desktop app).
 * The fragment never reaches the server.
 * Only option keys and values on each tool's allow-list are read or written.
 * Inputs, outputs, keys and file names never go in the URL.
 */
export type OptionRule = readonly string[] | ((value: string) => boolean);
export type OptionSchema = Readonly<Record<string, OptionRule>>;
export type OptionValues<S extends OptionSchema> = { [K in keyof S]: string };

function allowed(rule: OptionRule, value: string) {
  return typeof rule === 'function' ? value.length <= 64 && rule(value) : rule.includes(value);
}

export function parseToolOptions<S extends OptionSchema>(query: string, schema: S, defaults: OptionValues<S>): OptionValues<S> {
  const params = new URLSearchParams(query);
  const values = { ...defaults };
  for (const key of Object.keys(schema) as (keyof S & string)[]) {
    const value = params.get(key);
    if (value !== null && allowed(schema[key], value)) values[key] = value as OptionValues<S>[typeof key];
  }
  return values;
}

/** Non-default values only, in schema order, so a tool with default settings keeps a clean page URL. */
export function serializeToolOptions<S extends OptionSchema>(values: OptionValues<S>, schema: S, defaults: OptionValues<S>): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(schema) as (keyof S & string)[]) {
    const value = values[key];
    if (value !== defaults[key] && allowed(schema[key], value)) params.set(key, value);
  }
  return params.toString();
}

/** Tool options that start from the URL and keep it in sync without adding history entries. */
/** Options of the tool page being shown (see `ToolPage`); they replace the tool's defaults. */
export const ToolPresetContext = createContext<Readonly<Record<string, string>>>({});

export function useToolOptions<S extends OptionSchema>(schema: S, toolDefaults: OptionValues<S>) {
  const preset = useContext(ToolPresetContext);
  const withPreset = () => {
    const merged = { ...toolDefaults };
    for (const key of Object.keys(schema) as (keyof S & string)[]) {
      const value = preset[key];
      if (value !== undefined && allowed(schema[key], value)) merged[key] = value as OptionValues<S>[typeof key];
    }
    return merged;
  };
  const read = (base: OptionValues<S>) => parseToolOptions(typeof location === 'undefined' ? '' : currentRoute().query, schema, base);
  const [state, setState] = useState(() => {
    const defaults = withPreset();
    return { preset, defaults, values: read(defaults) };
  });
  // Moving to another preset page of the same tool keeps the view (and its input) but takes that page's options.
  let current = state;
  if (state.preset !== preset) {
    const defaults = withPreset();
    current = { preset, defaults, values: read(defaults) };
    setState(current);
  }
  const { defaults, values } = current;
  const setValues = (update: (values: OptionValues<S>) => OptionValues<S>) =>
    setState((previous) => ({ ...previous, values: update(previous.values) }));

  function set(key: keyof S & string, value: string) {
    if (!allowed(schema[key], value)) return;
    setValues((current) => {
      const next = { ...current, [key]: value };
      replaceRoute({ query: serializeToolOptions(next, schema, defaults) });
      return next;
    });
  }

  return [values, set] as const;
}
