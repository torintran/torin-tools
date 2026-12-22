import { cleanHtml } from '../../shared/clean-html.ts';

/** Text, headings, lists, tables and pictures of a Word file. Page layout, headers and footers are not in the result. */
export async function docxToHtml(file: File): Promise<string> {
  // The browser build needs no Node modules.
  const { default: mammoth } = await import('mammoth/mammoth.browser.js') as unknown as { default: typeof import('mammoth') };
  return cleanHtml((await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value);
}
