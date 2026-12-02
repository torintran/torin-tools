import { bigquery, formatDialect, mariadb, mysql, plsql, postgresql, sql, sqlite, transactsql, type DialectOptions } from 'sql-formatter';

/** SQL formatting with sql-formatter; only the dialects listed here are bundled. */
export const dialects = {
  sql, mysql, mariadb, postgresql, tsql: transactsql, sqlite, plsql, bigquery,
} as const satisfies Record<string, DialectOptions>;
export type DialectName = keyof typeof dialects;
export const dialectNames = Object.keys(dialects) as DialectName[];
export const maxInputLength = 1024 * 1024;

export type SqlOptions = { dialect: DialectName; indent: '2' | '4' | 'tab'; keywordCase: 'upper' | 'lower' | 'preserve' };

export class SqlFormatError extends Error {
  constructor(readonly code: 'empty' | 'tooLarge' | 'syntax', readonly line?: number, readonly column?: number, readonly detail?: string) {
    super(code);
    this.name = 'SqlFormatError';
  }
}

/** Placeholders accepted in every dialect: ?, :name, @name and $1, as used by most drivers and ORMs. */
const paramTypes = { positional: true, named: [':', '@'], numbered: ['$'] } as const;

export function formatSql(input: string, options: SqlOptions): string {
  if (input.length > maxInputLength) throw new SqlFormatError('tooLarge');
  if (!input.trim()) throw new SqlFormatError('empty');
  try {
    return formatDialect(input, {
      dialect: dialects[options.dialect],
      tabWidth: options.indent === '4' ? 4 : 2,
      useTabs: options.indent === 'tab',
      keywordCase: options.keywordCase,
      linesBetweenQueries: 1,
      paramTypes: { positional: paramTypes.positional, named: [...paramTypes.named], numbered: [...paramTypes.numbered] },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const where = /at line (\d+) column (\d+)/.exec(message);
    const detail = message.split('\n')[0].replace(/ at line \d+ column \d+\.?$/, '').replace(/^Parse error:? ?/, '');
    throw new SqlFormatError('syntax', where ? Number(where[1]) : undefined, where ? Number(where[2]) : undefined, detail);
  }
}
