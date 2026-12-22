import type { Field, L, Mode } from '../../shared/quick-tool/types.ts';

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export const count = (text: string) => [...graphemes.segment(text)].length;
/** X counts every link as 23, and characters outside its Latin ranges (emoji, CJK) as 2. */
export function countX(text: string) {
  let total = 0;
  const rest = text.normalize('NFC').replace(/https?:\/\/[^\s]+/gi, () => { total += 23; return ''; });
  for (const { segment } of graphemes.segment(rest)) {
    if (/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(segment)) { total += 2; continue; }
    for (const char of segment) { const code = char.codePointAt(0)!; total += code <= 0x10ff || (code >= 0x2000 && code <= 0x200d) || (code >= 0x2010 && code <= 0x201f) || (code >= 0x2032 && code <= 0x2037) ? 1 : 2; }
  }
  return total;
}
const limits: readonly (readonly [string, L, number, boolean?])[] = [['X', ['Post', 'Bài đăng'], 280, true], ['Threads', ['Post', 'Bài đăng'], 500], ['Bluesky', ['Post', 'Bài đăng'], 300], ['Mastodon', ['Post', 'Bài đăng'], 500], ['Instagram', ['Caption', 'Chú thích'], 2200], ['Instagram', ['Bio', 'Tiểu sử'], 150], ['LinkedIn', ['Post', 'Bài đăng'], 3000], ['Facebook', ['Post', 'Bài đăng'], 63_206], ['TikTok', ['Caption', 'Chú thích'], 4000], ['YouTube', ['Title', 'Tiêu đề'], 100], ['YouTube', ['Description', 'Mô tả'], 5000], ['Pinterest', ['Description', 'Mô tả'], 800], ['Google', ['Page title', 'Tiêu đề trang'], 60], ['Google', ['Meta description', 'Mô tả trang'], 160], ['SMS', ['One message', 'Một tin nhắn'], 160]];
const input = (example: readonly [string, string]): Field => ({ id: 'text', kind: 'area', label: ['Input', 'Đầu vào'], placeholder: ['Type or paste your post…', 'Gõ hoặc dán bài đăng…'], example });

/** Splits at sentence or word ends so each part, with its counter, fits the limit. */
export function splitThread(text: string, limit: number, numbered: boolean, measure: (text: string) => number) {
  const build = (reserve: number) => {
    const parts: string[] = [];
    let part = '';
    const room = limit - reserve, flush = () => { if (part.trim()) parts.push(part.trim()); part = ''; };
    for (const sentence of text.trim().match(/[^.!?…\n]+[.!?…]*[”"')\]]*\s*|\n+|[.!?…]+\s*/g) ?? []) {
      if (measure((part + sentence).trim()) <= room) { part += sentence; continue; }
      if (part.trim()) flush();
      if (measure(sentence.trim()) <= room) { part = sentence; continue; }
      for (const word of sentence.split(/(?<=\s)/)) {
        if (measure((part + word).trim()) > room) flush();
        let rest = word;
        while (measure(rest.trim()) > room) { const cut = [...graphemes.segment(rest)].map(({ segment }) => segment); let size = cut.length; while (size > 1 && measure(cut.slice(0, size).join('')) > room) size = Math.floor(size * .8); parts.push(cut.slice(0, size).join('')); rest = cut.slice(size).join(''); }
        part += rest;
      }
    }
    flush();
    return parts;
  };
  if (!numbered) return build(0);
  for (let digits = 1; ; digits++) { const parts = build(digits * 2 + 2); if (String(parts.length).length <= digits) return parts.length > 1 ? parts.map((part, index) => `${part} ${index + 1}/${parts.length}`) : build(0); }
}
export const modes: readonly Mode[] = [
  { id: 'social-character-counter', textless: true, fields: [input(['Big news: our new search is live! 🎉 Try it at https://example.com/search', 'Tin vui: tính năng tìm kiếm mới đã có! 🎉 Thử tại https://example.com/search'])], run: (values, { num, t }) => {
    const plain = count(values.text), x = countX(values.text);
    return { rows: [[['Characters', 'Số ký tự'], num(plain)]], table: { head: [['Where', 'Nơi đăng'], ['Used', 'Đã dùng'], ['Limit', 'Giới hạn'], ['Left', 'Còn lại']], rows: limits.map(([name, part, limit, special]) => { const used = special ? x : plain; return [`${name} · ${t(part)}`, num(used), num(limit), used > limit ? t([`${num(used - limit)} too many`, `Thừa ${num(used - limit)}`]) : num(limit - used)]; }) }, note: ['X counts a link as 23, and an emoji or a letter such as ệ as 2. Google shows about this much; it is not a hard limit. Networks change limits from time to time.', 'X tính mỗi liên kết là 23, mỗi emoji hoặc chữ như ệ là 2. Google hiển thị khoảng chừng này, không phải giới hạn cứng. Các mạng có thể đổi giới hạn.'] };
  } },
  { id: 'thread-splitter', fields: [input(['Our team spent a year rebuilding search. Here is what we learned. First, measure before you change anything. We logged every slow query for a month. Second, small steps win. We shipped eleven releases instead of one. Third, tell people early. The best ideas came from users who tried the beta and wrote to us.', 'Nhóm mình mất một năm để làm lại phần tìm kiếm. Đây là những gì tụi mình học được. Một, hãy đo trước khi đổi. Tụi mình ghi lại mọi truy vấn chậm trong một tháng. Hai, đi từng bước nhỏ. Tụi mình ra mười một bản thay vì một bản lớn. Ba, chia sẻ sớm. Ý tưởng hay nhất đến từ người dùng bản thử.']), { id: 'limit', kind: 'select', label: ['Network', 'Mạng'], options: [['280', 'X (280)'], ['500', 'Threads, Mastodon (500)'], ['300', 'Bluesky (300)']] }, { id: 'numbers', kind: 'check', label: ['Number the posts', 'Đánh số bài'], initial: '1' }],
    run: (values, { num }) => { const parts = splitThread(values.text, Number(values.limit), values.numbers === '1', values.limit === '280' ? countX : count); return { text: parts.join('\n\n---\n\n'), note: [`${num(parts.length)} posts.`, `${num(parts.length)} bài.`] }; } },
  { id: 'line-break-formatter', fields: [input(['Morning in Hue\n\nCoffee first\n\n\nThen a walk by the river', 'Buổi sáng ở Huế\n\nCà phê trước\n\n\nRồi đi dạo bên sông'])], run: (values) => ({ text: values.text.replace(/\r\n?/g, '\n').split('\n').map((line) => line.trimEnd() || '\u2800').join('\n'), note: ['Empty lines hold an invisible character (U+2800), so Instagram and other apps keep them.', 'Dòng trống có một ký tự vô hình (U+2800) để Instagram và các ứng dụng khác giữ nguyên.'] }) },
  { id: 'hashtag-formatter', fields: [input(['street food, Hue Vietnam\ntravel', 'ẩm thực đường phố, Huế\ndu lịch']), { id: 'style', kind: 'select', label: ['Style', 'Kiểu'], options: [['pascal', '#StreetFood'], ['lower', '#streetfood']] }, { id: 'accents', kind: 'check', label: ['Remove accents', 'Bỏ dấu'] }, { id: 'lines', kind: 'check', label: ['One per line', 'Mỗi dòng một hashtag'] }], run: (values, { num }) => {
    const tags = values.text.split(/[,;\n#]+/).map((phrase) => {
      const words = (values.accents === '1' ? phrase.normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D') : phrase.normalize('NFC')).match(/[\p{L}\p{M}\p{N}_]+/gu) ?? [];
      return words.map((word) => values.style === 'lower' ? word.toLowerCase() : word[0].toUpperCase() + word.slice(1)).join('');
    }).filter(Boolean);
    const unique = [...new Map(tags.map((tag) => [tag.toLowerCase(), '#' + tag])).values()];
    return { text: unique.join(values.lines === '1' ? '\n' : ' '), note: [`${num(unique.length)} hashtags. Each network has its own limit.`, `${num(unique.length)} hashtag. Mỗi mạng có giới hạn riêng.`] };
  } },
];
