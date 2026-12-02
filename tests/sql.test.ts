import assert from 'node:assert/strict';
import test from 'node:test';
import { dialectNames, formatSql, SqlFormatError, type SqlOptions } from '../src/tools/sql-formatter/format.ts';

const base: SqlOptions = { dialect: 'sql', indent: '2', keywordCase: 'upper' };
const query = "select a, b from t where x = ? and y = :name and z = $1 and w = @p -- keep\n/* block */; insert into t values (1, 'it''s')";

test('formats with indentation, keyword case and a blank line between statements', () => {
  assert.equal(formatSql('select a from t; select b from u', base), 'SELECT\n  a\nFROM\n  t;\n\nSELECT\n  b\nFROM\n  u');
  assert.equal(formatSql('SELECT a FROM t', { ...base, indent: 'tab', keywordCase: 'lower' }), 'select\n\ta\nfrom\n\tt');
  assert.equal(formatSql('Select a From t', { ...base, indent: '4', keywordCase: 'preserve' }), 'Select\n    a\nFrom\n    t');
});

test('keeps comments, strings and every placeholder style in all dialects', () => {
  for (const dialect of dialectNames) {
    const output = formatSql(dialect === 'postgresql' ? query.replace('a,', 'a::int,') : query, { ...base, dialect });
    for (const part of ['-- keep', '/* block */', '?', ':name', '$1', '@p']) assert.ok(output.includes(part), dialect + ' keeps ' + part);
    if (dialect !== 'bigquery') assert.ok(output.includes("'it''s'"), dialect + ' keeps the string');
  }
});

test('dialect-specific syntax', () => {
  assert.match(formatSql('select top 10 [a] from t', { ...base, dialect: 'tsql' }), /SELECT\s+TOP 10\s+\[a\]/);
  assert.match(formatSql('select `a` from t limit 1', { ...base, dialect: 'mysql' }), /`a`[\s\S]*LIMIT\s+1/);
  assert.match(formatSql('select a::text from t', { ...base, dialect: 'postgresql' }), /a::text/);
});

test('reports errors with line and column', () => {
  assert.throws(() => formatSql("select\n'a from t", { ...base, dialect: 'mysql' }),
    (error) => error instanceof SqlFormatError && error.code === 'syntax' && error.line === 2 && error.column === 1);
  assert.throws(() => formatSql('   ', base), (error) => error instanceof SqlFormatError && error.code === 'empty');
});
