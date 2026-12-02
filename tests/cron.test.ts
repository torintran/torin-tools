import assert from 'node:assert/strict';
import test from 'node:test';
import { CronInputError, describeCron, nextRuns, observesDst, parseCron } from '../src/tools/cron-expression-parser/cron.ts';

const from = new Date('2026-12-02T00:00:00Z');
const iso = (dates: Date[]) => dates.map((date) => date.toISOString());
const code = (input: string) => { try { parseCron(input); return 'ok'; } catch (error) { return (error as CronInputError).code; } };

test('reads 5 and 6 fields and expands macros', () => {
  assert.deepEqual(parseCron(' */15  9-17 * * 1-5 ').fields.map(({ name }) => name), ['minute', 'hour', 'day', 'month', 'weekday']);
  assert.equal(parseCron('0 30 9 * * MON-FRI').hasSeconds, true);
  assert.equal(parseCron('@daily').expanded, '0 0 * * *');
  assert.equal(parseCron('@Weekly').expanded, '0 0 * * 0');
});

test('next runs in UTC and in a named zone', () => {
  assert.deepEqual(iso(nextRuns('*/15 * * * *', 3, from, 'UTC')), ['2026-12-02T00:15:00.000Z', '2026-12-02T00:30:00.000Z', '2026-12-02T00:45:00.000Z']);
  assert.deepEqual(iso(nextRuns('30 2 * * *', 1, from, 'Asia/Ho_Chi_Minh')), ['2026-12-02T19:30:00.000Z']);
});

test('Quartz-style L, W and # work', () => {
  assert.deepEqual(iso(nextRuns('0 0 L * *', 2, from, 'UTC')), ['2026-12-31T00:00:00.000Z', '2027-01-31T00:00:00.000Z']);
  assert.deepEqual(iso(nextRuns('0 0 * * 5#2', 1, from, 'UTC')), ['2026-12-11T00:00:00.000Z']);
  assert.deepEqual(iso(nextRuns('0 0 15W * *', 1, new Date('2027-05-01T00:00:00Z'), 'UTC')), ['2027-05-14T00:00:00.000Z']);
});

test('day of month and day of week use OR by default, AND on request', () => {
  const info = parseCron('0 0 1 * 1');
  assert.equal(info.dayConflict, true);
  assert.deepEqual(iso(nextRuns(info.expanded, 1, from, 'UTC')), ['2026-12-07T00:00:00.000Z']);
  assert.deepEqual(iso(nextRuns(info.expanded, 1, from, 'UTC', true)), ['2027-02-01T00:00:00.000Z']);
  assert.equal(parseCron('0 0 1 * *').dayConflict, false);
  assert.equal(parseCron('0 0 ? * MON').dayConflict, false);
});

test('a date that never exists gives no runs instead of searching forever', () => {
  assert.deepEqual(nextRuns('0 0 30 2 *', 5, from, 'UTC'), []);
});

test('explains errors with a code', () => {
  assert.equal(code(''), 'empty');
  assert.equal(code('@reboot'), 'reboot');
  assert.equal(code('a b'), 'parts');
  assert.equal(code('0 0 0 1 1 * 2030'), 'parts');
  assert.equal(code('*/0 * * * *'), 'step');
  assert.equal(code('5-1 * * * *'), 'range');
  assert.equal(code('61 * * * *'), 'value');
  assert.equal(code('x * * * *'), 'invalid');
});

test('describes in English and Vietnamese', () => {
  assert.equal(describeCron('*/15 * * * *', 'en'), 'Every 15 minutes');
  assert.equal(describeCron('0 30 9 * * 1-5', 'en'), 'At 09:30, Monday through Friday');
  assert.equal(describeCron('0 0 1 * 1', 'vi'), 'Vào 00:00, vào ngày 1 của tháng, hoặc vào Thứ 2');
});

test('detects zones with daylight saving time', () => {
  assert.equal(observesDst('Europe/Berlin', 2026), true);
  assert.equal(observesDst('Asia/Ho_Chi_Minh', 2026), false);
  assert.equal(observesDst('UTC', 2026), false);
});
