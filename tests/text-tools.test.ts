import assert from 'node:assert/strict';
import test from 'node:test';
import { convertCase, slugify, splitWords } from '../src/tools/case-converter/case.ts';
import { decodeEntities, encodeEntities, hasReferences } from '../src/tools/html-entities/entities.ts';

test('HTML entities: minimal and non-ASCII encoding in named, decimal and hex form', () => {
  const text = `Việt & <b>"hi"</b> it's 😀`;
  assert.equal(encodeEntities(text, 'minimal', 'named'), 'Việt &amp; &lt;b&gt;&quot;hi&quot;&lt;/b&gt; it&apos;s 😀');
  assert.equal(encodeEntities(text, 'nonAscii', 'named'), 'Vi&#7879;t &amp; &lt;b&gt;&quot;hi&quot;&lt;/b&gt; it&apos;s &#128512;');
  assert.equal(encodeEntities('é😀<', 'nonAscii', 'decimal'), '&#233;&#128512;&#60;');
  assert.equal(encodeEntities('é😀<', 'nonAscii', 'hex'), '&#xE9;&#x1F600;&#x3C;');
  assert.equal(encodeEntities('©', 'nonAscii', 'named'), '&copy;');
});

test('HTML entities: decoding follows WHATWG rules', () => {
  assert.equal(decodeEntities('&eacute;&nbsp;&NotNestedGreaterGreater;'), 'é ⪢̸');
  assert.equal(decodeEntities('&amp &copy 2026 &notit;'), '& © 2026 ¬it;');
  assert.equal(decodeEntities('&#0;&#xD800;&#x110000;'), '���');
  assert.equal(decodeEntities('&#128;&#x1F600;'), '€😀');
  assert.equal(decodeEntities('&amp;amp;'), '&amp;');
  assert.equal(hasReferences('a &amp; b'), true);
  assert.equal(hasReferences('a & b; &#; &x'), false);
});

test('case: word boundaries for acronyms, digits and separators', () => {
  assert.deepEqual(splitWords('XMLHttpRequest'), ['XML', 'Http', 'Request']);
  assert.deepEqual(splitWords('v2Api'), ['v2', 'Api']);
  assert.deepEqual(splitWords('getHTTPResponseCode'), ['get', 'HTTP', 'Response', 'Code']);
  assert.deepEqual(splitWords('user_id--name.v2'), ['user', 'id', 'name', 'v2']);
  assert.deepEqual(splitWords('Tiếng Việt'), ['Tiếng', 'Việt']);
});

test('case: every style, line by line', () => {
  const input = 'hello world_fooBar\nXMLHttpRequest';
  const expected = {
    camel: 'helloWorldFooBar\nxmlHttpRequest', pascal: 'HelloWorldFooBar\nXmlHttpRequest', snake: 'hello_world_foo_bar\nxml_http_request',
    constant: 'HELLO_WORLD_FOO_BAR\nXML_HTTP_REQUEST', kebab: 'hello-world-foo-bar\nxml-http-request', train: 'Hello-World-Foo-Bar\nXml-Http-Request',
    dot: 'hello.world.foo.bar\nxml.http.request', path: 'hello/world/foo/bar\nxml/http/request', title: 'Hello World Foo Bar\nXml Http Request',
    sentence: 'Hello world foo bar\nXml http request', lower: 'hello world_foobar\nxmlhttprequest', upper: 'HELLO WORLD_FOOBAR\nXMLHTTPREQUEST',
  } as const;
  for (const [name, value] of Object.entries(expected)) assert.equal(convertCase(input, name as keyof typeof expected), value, name);
  assert.equal(convertCase('İstanbul', 'kebab'), 'istanbul');
  assert.equal(convertCase('straße', 'upper'), 'STRASSE');
});

test('slugs remove Vietnamese accents, emoji and symbols, and cut at a word', () => {
  const options = { separator: '-', maxLength: 0, lowercase: true } as const;
  assert.equal(slugify('Tiếng Việt: Đường phố 😀 rất đẹp!', options), 'tieng-viet-duong-pho-rat-dep');
  assert.equal(slugify("C'est l’été — Straße\nSecond line", options), 'cest-lete-strasse\nsecond-line');
  assert.equal(slugify('Một hai ba bốn năm', { separator: '_', maxLength: 12, lowercase: true }), 'mot_hai_ba');
  assert.equal(slugify('Supercalifragilistic', { separator: '-', maxLength: 5, lowercase: false }), 'Super');
});
