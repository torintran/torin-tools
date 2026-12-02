import Papa from 'papaparse';
import { Document, isAlias, isScalar, parseAllDocuments, visit, type Node } from 'yaml';
import { findPrecisionLoss } from '../json-formatter/format.ts';

/**
 * JSON (RFC 8259), YAML 1.2 (core schema) and CSV (RFC 4180) in any direction.
 * Every format is read into plain JavaScript values first, then written out.
 */
export const formats = ['json', 'yaml', 'csv'] as const;
export type DataFormat = typeof formats[number];
export const delimiters = { comma: ',', semicolon: ';', tab: '\t', pipe: '|' } as const;
export type DelimiterName = keyof typeof delimiters;
export const maxInputLength = 5 * 1024 * 1024;

export type ConvertOptions = {
  from: DataFormat;
  to: DataFormat;
  indent: 2 | 4;
  /** CSV input: 'auto' guesses from , ; tab and |. */
  csvDelimiter: DelimiterName | 'auto';
  /** CSV output. */
  outDelimiter: DelimiterName;
  /** CSV: the first row holds column names. */
  header: boolean;
  /** CSV input: read numbers, true/false and null; otherwise every cell stays text. */
  types: boolean;
};

export type ConvertWarning =
  | { code: 'precision'; count: number }
  | { code: 'yamlBoolean'; sample: string }
  | { code: 'leadingZero'; sample: string }
  | { code: 'comments' }
  | { code: 'aliases' }
  | { code: 'multiDoc'; count: number }
  | { code: 'formula'; sample: string }
  | { code: 'mixedKeys' }
  | { code: 'csvRows'; count: number };

export type ConvertErrorCode = 'empty' | 'tooLarge' | 'json' | 'yaml' | 'csv' | 'aliasLimit';

export class ConvertError extends Error {
  constructor(readonly code: ConvertErrorCode, readonly line?: number, readonly column?: number, readonly detail?: string) {
    super(code);
    this.name = 'ConvertError';
  }
}

export type ConvertResult = { output: string; warnings: ConvertWarning[]; delimiter?: DelimiterName };

function lineColumn(text: string, offset: number) {
  const before = text.slice(0, offset);
  const line = before.split('\n').length;
  return { line, column: offset - before.lastIndexOf('\n') };
}

function readJson(input: string, warnings: ConvertWarning[]) {
  try {
    const value: unknown = JSON.parse(input);
    const loss = findPrecisionLoss(input);
    if (loss.count) warnings.push({ code: 'precision', count: loss.count });
    return value;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const lineMatch = /line (\d+) column (\d+)/.exec(message);
    if (lineMatch) throw new ConvertError('json', Number(lineMatch[1]), Number(lineMatch[2]), message);
    const position = /position (\d+)/.exec(message);
    const where = position ? lineColumn(input, Number(position[1])) : undefined;
    throw new ConvertError('json', where?.line, where?.column, message);
  }
}

const yaml11Booleans = /^(?:y|Y|yes|Yes|YES|n|N|no|No|NO|on|On|ON|off|Off|OFF)$/;

function readYaml(input: string, warnings: ConvertWarning[]) {
  const documents = parseAllDocuments(input, { version: '1.2', prettyErrors: true });
  if (!Array.isArray(documents)) return null; // only an empty stream gives the EmptyStream marker
  let comments = false;
  let aliases = false;
  let precision = 0;
  let yamlBoolean: string | undefined;
  let leadingZero: string | undefined;
  const values = documents.map((document) => {
    const [error] = document.errors;
    if (error) {
      const position = error.linePos?.[0];
      throw new ConvertError('yaml', position?.line, position?.col, error.message.split('\n')[0].replace(/ at line \d+, column \d+:?$/, ''));
    }
    if (document.commentBefore || document.comment) comments = true;
    visit(document, (_key, node) => {
      const item = node as Node & { comment?: string | null; commentBefore?: string | null };
      if (item.comment || item.commentBefore) comments = true;
      if (isAlias(node)) aliases = true;
      if (isScalar(node) && node.type === 'PLAIN' && typeof node.source === 'string') {
        const source = node.source.trim();
        if (typeof node.value === 'string' && yaml11Booleans.test(source)) yamlBoolean ??= source;
        if (typeof node.value === 'number' && /^[-+]?0\d+$/.test(source)) leadingZero ??= source;
        if (typeof node.value === 'number' && /^[-+]?\d+$/.test(source) && !Number.isSafeInteger(node.value)) precision++;
      }
    });
    try {
      return document.toJS({ maxAliasCount: 1000 });
    } catch (error) {
      throw new ConvertError('aliasLimit', undefined, undefined, error instanceof Error ? error.message : undefined);
    }
  });
  if (comments) warnings.push({ code: 'comments' });
  if (aliases) warnings.push({ code: 'aliases' });
  if (precision) warnings.push({ code: 'precision', count: precision });
  if (yamlBoolean) warnings.push({ code: 'yamlBoolean', sample: yamlBoolean });
  if (leadingZero) warnings.push({ code: 'leadingZero', sample: leadingZero });
  if (values.length > 1) warnings.push({ code: 'multiDoc', count: values.length });
  return values.length === 1 ? values[0] : values;
}

/** A cell becomes a number only when writing the number back gives the same text, so 007 and 12345678901234567890 stay text. */
function typedCell(cell: string): unknown {
  if (cell === 'true') return true;
  if (cell === 'false') return false;
  if (cell === 'null') return null;
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][-+]?\d+)?$/.test(cell)) {
    const number = Number(cell);
    if (Number.isFinite(number) && String(number) === cell) return number;
  }
  return cell;
}

function setPath(target: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.');
  if (parts.some((part) => !part) || parts.length === 1) { target[path] = value; return; }
  let node = target;
  for (const part of parts.slice(0, -1)) {
    const next = node[part];
    if (next === undefined) node = (node[part] = {}) as Record<string, unknown>;
    else if (next && typeof next === 'object' && !Array.isArray(next)) node = next as Record<string, unknown>;
    else { target[path] = value; return; } // "a" and "a.b" both exist: keep the flat name
  }
  node[parts.at(-1)!] = value;
}

function readCsv(input: string, options: ConvertOptions, warnings: ConvertWarning[]) {
  const text = input.replace(/^﻿/, '');
  const result = Papa.parse<string[]>(text, {
    delimiter: options.csvDelimiter === 'auto' ? '' : delimiters[options.csvDelimiter],
    delimitersToGuess: [',', ';', '\t', '|'],
    skipEmptyLines: 'greedy',
  });
  const error = result.errors.find(({ type }) => type !== 'Delimiter');
  if (error) {
    const row = error.row ?? 0;
    throw new ConvertError('csv', row + 1, undefined, error.message);
  }
  const used = Object.entries(delimiters).find(([, char]) => char === result.meta.delimiter)?.[0] as DelimiterName | undefined;
  const rows = result.data;
  const cell = options.types ? typedCell : (value: string) => value;
  if (!options.header) return { value: rows.map((row) => row.map(cell)), delimiter: used };
  const [names = [], ...body] = rows;
  const value = body.map((row) => {
    const record: Record<string, unknown> = {};
    names.forEach((name, index) => setPath(record, name, cell(row[index] ?? '')));
    return record;
  });
  if (body.some((row) => row.length !== names.length)) warnings.push({ code: 'csvRows', count: body.filter((row) => row.length !== names.length).length });
  return { value, delimiter: used };
}

function flatten(value: unknown, prefix: string, into: Map<string, unknown>) {
  if (value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).length) {
    for (const [key, item] of Object.entries(value)) flatten(item, prefix ? prefix + '.' + key : key, into);
  } else {
    into.set(prefix || 'value', value);
  }
}

function cellText(value: unknown) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function writeCsv(value: unknown, options: ConvertOptions, warnings: ConvertWarning[]) {
  const records = Array.isArray(value) ? value : [value];
  let rows: string[][];
  if (records.length && records.every(Array.isArray)) {
    rows = (records as unknown[][]).map((row) => row.map(cellText));
  } else {
    const flat = records.map((record) => {
      const fields = new Map<string, unknown>();
      if (record && typeof record === 'object' && !Array.isArray(record)) flatten(record, '', fields);
      else fields.set('value', record);
      return fields;
    });
    const columns = [...new Set(flat.flatMap((fields) => [...fields.keys()]))];
    if (flat.some((fields) => fields.size !== columns.length)) warnings.push({ code: 'mixedKeys' });
    rows = flat.map((fields) => columns.map((column) => cellText(fields.get(column))));
    if (options.header) rows.unshift(columns);
  }
  const formula = rows.flat().find((cell) => /^[=+\-@\t\r]/.test(cell) && !/^[-+]?\d/.test(cell));
  if (formula) warnings.push({ code: 'formula', sample: formula.slice(0, 20) });
  return Papa.unparse(rows, { delimiter: delimiters[options.outDelimiter], newline: '\r\n', header: false });
}

export function convertData(input: string, options: ConvertOptions): ConvertResult {
  if (input.length > maxInputLength) throw new ConvertError('tooLarge');
  if (!input.trim()) throw new ConvertError('empty');
  const warnings: ConvertWarning[] = [];
  let value: unknown;
  let delimiter: DelimiterName | undefined;
  if (options.from === 'json') value = readJson(input, warnings);
  else if (options.from === 'yaml') value = readYaml(input, warnings);
  else ({ value, delimiter } = readCsv(input, options, warnings));

  let output: string;
  if (options.to === 'json') output = JSON.stringify(value, null, options.indent) ?? 'null';
  else if (options.to === 'yaml') output = new Document(value, { version: '1.2' }).toString({ indent: options.indent, lineWidth: 0 });
  else output = writeCsv(value, options, warnings);
  return { output, warnings, delimiter };
}
