import type { Context, Field, L, Row, Values } from '../quick-tool/types.ts';

/**
 * A file tool is described like a quick tool (../quick-tool/types.ts), but works on files the user
 * chooses: `run` gets the files and settings and returns new files, facts or text. The shared view draws
 * the picker, settings, previews, downloads and errors. Files are read in the browser and never sent.
 */
export type Region = { /** Fractions of the picture, from its top left corner. */ x: number; y: number; width: number; height: number; /** Page the area is on, where the tool shows pages one at a time. */ page?: number };
export type OutputFile = { name: string; blob: Blob; /** Shown with the size, such as "1200 × 800". */ detail?: string; /** Size before, to show the saving. */ before?: number };
export type FileOutput = { files?: readonly OutputFile[]; rows?: readonly Row[]; table?: { head: readonly L[]; rows: readonly (readonly string[])[] }; text?: string; textFile?: { name: string; type: string }; note?: L };

/** Thrown by `check` when the user has changed something, to stop work that is no longer wanted. */
export class Superseded extends Error {}

export type FileContext = Context & {
  regions: readonly Region[];
  /** Stops with an exception once the user has changed something. Call it inside long loops. */
  check: () => void;
  /** Share of the work done, 0 to 1. */
  progress: (share: number) => void;
};
export type FileMode = {
  id: string;
  fields: readonly Field[];
  /** `accept` of the file picker. Left out: any file. */
  accept?: string;
  /** Most files taken at once; 1 if not set. */
  max?: number;
  /** Fewest files needed; 1 if not set. 0 for tools that can work without a file. */
  min?: number;
  /** The user picks a whole folder; each file knows its place through `webkitRelativePath`. */
  folder?: boolean;
  /** The order of the files matters, so they can be moved. */
  ordered?: boolean;
  /** The user draws one or many areas on the first picture. `aspect` names the field with a "w:h" ratio. */
  region?: 'one' | 'many';
  aspect?: string;
  /** Picture of the first file to draw areas on, for files that are not pictures. `pageField` names the field with its page. */
  picture?: (file: File, values: Values) => Promise<File>;
  pageField?: string;
  /** Shows the pages of the first PDF, to pick or arrange them in the text field named here. */
  pages?: { field: string; arrange?: boolean };
  /** Plays the first file. `part` adds buttons that put the current time in the fields `start` and `end`. */
  player?: 'whole' | 'part';
  /** Slow work starts from a button with this label instead of after every change. */
  action?: L;
  hint?: L;
  run: (files: readonly File[], values: Values, context: FileContext) => FileOutput | Promise<FileOutput>;
};
