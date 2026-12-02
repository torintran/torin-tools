import { useState } from 'react';

/**
 * Shareable tool settings in the URL hash, e.g. `#uuid?version=v4&count=10`.
 * Only option keys and values on each tool's allow-list are read or written.
 * Inputs, outputs, keys and file names never go in the URL.
 */
export type OptionRule = readonly string[] | ((value: string) => boolean);
export type OptionSchema = Readonly<Record<string, OptionRule>>;
export type OptionValues<S extends OptionSchema> = { [K in keyof S]: string };

function allowed(rule: OptionRule, value: string) {
  return typeof rule === 'function' ? value.length <= 64 && rule(value) : rule.includes(value);
}

export function splitRoute(hash: string): { route: string; query: string } {
  const raw = hash.startsWith('#') ? hash.slice(1) : hash;
  const index = raw.indexOf('?');
  return index < 0 ? { route: raw, query: '' } : { route: raw.slice(0, index), query: raw.slice(index + 1) };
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

/** Non-default values only, in schema order, so a tool with default settings keeps a clean `#id` URL. */
export function serializeToolOptions<S extends OptionSchema>(values: OptionValues<S>, schema: S, defaults: OptionValues<S>): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(schema) as (keyof S & string)[]) {
    const value = values[key];
    if (value !== defaults[key] && allowed(schema[key], value)) params.set(key, value);
  }
  return params.toString();
}

/** Tool options that start from the URL and keep it in sync without adding history entries. */
export function useToolOptions<S extends OptionSchema>(schema: S, defaults: OptionValues<S>) {
  const [values, setValues] = useState<OptionValues<S>>(() =>
    parseToolOptions(splitRoute(typeof location === 'undefined' ? '' : location.hash).query, schema, defaults));

  function set(key: keyof S & string, value: string) {
    if (!allowed(schema[key], value)) return;
    setValues((current) => {
      const next = { ...current, [key]: value };
      const { route } = splitRoute(location.hash);
      const query = serializeToolOptions(next, schema, defaults);
      history.replaceState(history.state, '', '#' + route + (query ? '?' + query : ''));
      return next;
    });
  }

  return [values, set] as const;
}
