import { serveWorker } from '../../shared/run-in-worker.ts';
import { convertData, ConvertError, type ConvertOptions, type ConvertResult } from './convert.ts';

export type ConvertJob = { input: string; options: ConvertOptions };
export type ConvertReply = { result: ConvertResult; error?: undefined }
  | { result?: undefined; error: { code: ConvertError['code']; line?: number; column?: number; detail?: string } };

serveWorker<ConvertJob, ConvertReply>(({ input, options }) => {
  try {
    return { result: convertData(input, options) };
  } catch (error) {
    if (error instanceof ConvertError) return { error: { code: error.code, line: error.line, column: error.column, detail: error.detail } };
    throw error;
  }
});
