# HTML Entity Encoder / Decoder

ID `html-entities`. Mã hóa và giải mã tham chiếu ký tự HTML ngay trên trình duyệt. Nhóm: Mã hóa.

- **Mã hóa tối thiểu:** chỉ `& < > " '`, đủ cho nội dung và thuộc tính có dấu nháy trong trang UTF-8 ([HTML: character references](https://html.spec.whatwg.org/multipage/syntax.html#character-references)).
- **Mã hóa ngoài ASCII:** thêm mọi code point > U+007E; mỗi emoji hoặc ký tự ngoài BMP thành đúng một tham chiếu (xử lý theo code point, không theo đơn vị UTF-16).
- **Kiểu:** tên khi có (`&eacute;`, qua `encodeNonAsciiHTML`/`escapeUTF8` của thư viện [entities](https://github.com/fb55/entities) 9.0.0, ký tự không có tên thành dạng thập phân), thập phân (`&#233;`) hoặc hex (`&#xE9;`).
- **Giải mã:** `decodeHTML` theo [luật tokenizer của HTML](https://html.spec.whatwg.org/multipage/parsing.html#character-reference-state): đủ 2.231 tên entity HTML5, tham chiếu cũ thiếu `;` (`&amp`, `&copy`), `&#128;`–`&#159;` theo bảng Windows-1252, `&#0;`, surrogate và code point > U+10FFFF thành U+FFFD.
- **Cảnh báo:** khi mã hóa dữ liệu đã có entity (sẽ thành `&amp;amp;`); khi kết quả giải mã vẫn còn entity, kèm nút "Giải mã tiếp".
- **Quyền riêng tư:** chỉ chiều, phạm vi, kiểu và chế độ tự động vào URL fragment.
- **Ngoài phạm vi:** escape cho chuỗi JavaScript và XML.

[Điểm vào](../../../src/tools/html-entities/tool.ts) · [Logic](../../../src/tools/html-entities/entities.ts) · [Kiểm thử](../../../tests/text-tools.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
