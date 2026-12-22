import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { degrees, PDFDocument, StandardFonts } from '@cantoo/pdf-lib';
import { openPdf, pdfFile, placePage, takePages, visible } from '../src/shared/pdf/document.ts';
import { undoPredictor } from '../src/shared/pdf/images.ts';
import { bookletOrder, formatOrder, formatPages, parseOrder, parsePages } from '../src/shared/pdf/pages.ts';
import { paperName } from '../src/tools/pdf-inspector/modes.ts';
import { roman } from '../src/tools/watermark-pdf/modes.ts';

const fixture = async (name: string) => new File([await readFile(new URL(`./fixtures/pdf/${name}.pdf`, import.meta.url))], name + '.pdf');

test('page lists read ranges, words and open ends, and refuse pages that do not exist', () => {
  assert.deepEqual(parsePages('1-3, 5, 8-', 9), [0, 1, 2, 4, 7, 8]);
  assert.deepEqual(parsePages('', 3), [0, 1, 2]);
  assert.deepEqual(parsePages('even', 5), [1, 3]);
  assert.deepEqual(parsePages('odd last', 4), [0, 2, 3]);
  assert.deepEqual(parsePages('3-1', 3), [2, 1, 0]);
  assert.deepEqual(parsePages('-2', 3), [0, 1]);
  for (const text of ['0', '4', '2-9', 'x', '-']) assert.throws(() => parsePages(text, 3), text);
  assert.equal(formatPages([0, 1, 2, 4]), '1-3, 5');
  assert.deepEqual(parseOrder('3, 1r90, 2', 3), [{ page: 2, turn: 0 }, { page: 0, turn: 90 }, { page: 1, turn: 0 }]);
  assert.equal(formatOrder(parseOrder('3, 1r90', 3)), '3, 1r90');
});

test('a booklet puts the outer pages on the first sheet and pads with blanks', () => {
  assert.deepEqual(bookletOrder(8), [7, 0, 1, 6, 5, 2, 3, 4]);
  assert.deepEqual(bookletOrder(5), [-1, 0, 1, -1, -1, 2, 3, 4]);
});

test('PNG row filters are undone', () => {
  // Two rows of two gray pixels each for every filter: 10 20 / 30 40.
  for (const [type, row] of [[0, [30, 40]], [1, [30, 10]], [2, [20, 20]], [3, [25, 15]], [4, [20, 10]]] as const) assert.deepEqual([...undoPredictor(Uint8Array.from([0, 10, 20, type, ...row]), 2, 1)], [10, 20, 30, 40], 'filter ' + type);
});

test('locked files open with the right password only, and come out unlocked with their title', async () => {
  for (const [name, password] of [['rc4', 'abc123'], ['aes', 'abc123'], ['owner', '']]) {
    const file = await fixture(name);
    await assert.rejects(openPdf(file), /protected/);
    const saved = new File([(await pdfFile(await openPdf(file, password), 'open')).blob], 'open.pdf'), again = await openPdf(saved);
    assert.equal(again.getTitle(), 'Synthetic', name);
    assert.equal(again.getPageCount(), 1);
    assert.doesNotMatch(Buffer.from(await saved.arrayBuffer()).toString('latin1'), /\/Encrypt/);
  }
  await assert.rejects(openPdf(await fixture('aes'), 'wrong'), /Wrong password/);
  await assert.rejects(openPdf(new File(['hello'], 'a.pdf')), /not a PDF/);
});

test('a new lock keeps the file closed without its password', async () => {
  const document = await PDFDocument.create();
  document.addPage([200, 100]);
  document.encrypt({ userPassword: 'mới', ownerPassword: 'x'.repeat(20), permissions: {} });
  const locked = new File([(await pdfFile(document, 'a')).blob], 'a.pdf');
  await assert.rejects(openPdf(locked), /protected/);
  assert.equal((await openPdf(locked, 'mới')).getPageCount(), 1);
});

test('places on turned pages are measured from the corner the reader sees', async () => {
  const document = await PDFDocument.create(), page = document.addPage([300, 200]);
  page.setCropBox(10, 20, 200, 100);
  assert.deepEqual({ ...visible(page).at(5, 6) }, { x: 15, y: 26 });
  for (const [turn, x, y] of [[90, 204, 25], [180, 205, 114], [270, 16, 115]]) {
    page.setRotation(degrees(turn));
    const seen = visible(page);
    assert.deepEqual([seen.width, seen.height], turn === 180 ? [200, 100] : [100, 200]);
    assert.deepEqual(seen.at(5, 6), { x, y }, String(turn));
  }
});

test('taken pages leave the others behind, and embedded pages fill their box', async () => {
  const source = await PDFDocument.create(), font = await source.embedFont(StandardFonts.Helvetica);
  for (const text of ['one', 'two']) source.addPage([100, 200]).drawText(text, { font });
  const taken = await takePages(source, [1]);
  assert.equal(taken.getPageCount(), 1);
  await assert.rejects(takePages(source, []), /No pages/);
  const target = await PDFDocument.create(), [embedded] = await target.embedPages([source.getPage(0)]);
  assert.deepEqual(placePage(target.addPage([400, 400]), embedded, 0, { x: 0, y: 0, width: 400, height: 400 }), { x: 100, y: 0, width: 200, height: 400 });
  assert.deepEqual(placePage(target.getPage(0), embedded, 90, { x: 0, y: 0, width: 400, height: 400 }), { x: 0, y: 100, width: 400, height: 200 });
});

test('paper sizes and Roman numerals', () => {
  assert.equal(paperName(841.89, 595.28), 'A4 (297 × 210 mm)');
  assert.equal(paperName(612, 792), 'Letter (216 × 279 mm)');
  assert.equal(paperName(100, 100), '35 × 35 mm');
  assert.deepEqual([4, 9, 14, 1994].map(roman), ['iv', 'ix', 'xiv', 'mcmxciv']);
});
