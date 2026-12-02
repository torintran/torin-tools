import { serveWorker } from '../../shared/run-in-worker.ts';
import { formatSql, SqlFormatError, type SqlOptions } from './format.ts';

export type SqlJob = { input: string; options: SqlOptions };
export type SqlReply = { output: string; error?: undefined }
  | { output?: undefined; error: { code: SqlFormatError['code']; line?: number; column?: number; detail?: string } };

serveWorker<SqlJob, SqlReply>(({ input, options }) => {
  try {
    return { output: formatSql(input, options) };
  } catch (error) {
    if (error instanceof SqlFormatError) return { error: { code: error.code, line: error.line, column: error.column, detail: error.detail } };
    throw error;
  }
});
