# Case Converter & Slug Generator

ID `case-converter`. Đổi kiểu chữ cho tên biến, tiêu đề và tạo slug URL. Nhóm: Văn bản. Custom Torin, không có chuẩn ngoài; quy tắc tách từ ghi dưới đây.

- **Tách từ:** ở mọi ký tự không phải chữ, số hoặc dấu kết hợp Unicode; chỗ chữ thường → chữ hoa (`fooBar`); trước chữ hoa cuối của từ viết tắt (`XMLHttpRequest` → `XML Http Request`); sau chữ số đứng trước chữ hoa (`v2Api` → `v2 Api`). Chữ số đi cùng chữ đứng trước.
- **12 kiểu:** camelCase, PascalCase, snake_case, CONSTANT_CASE, kebab-case, Train-Case, dot.case, path/case, Title Case, Sentence case, lowercase, UPPERCASE. Một dòng: hiện cả 12 kiểu, mỗi kiểu có nút copy. Nhiều dòng: chọn một kiểu, đổi từng dòng.
- **Hoa/thường:** `toLowerCase`/`toUpperCase` không theo ngôn ngữ (ß → SS). `İ` hạ thành `i` (bỏ U+0307) để tên biến không có dấu kết hợp. lowercase/UPPERCASE giữ nguyên dấu cách và ký hiệu.
- **Slug:** NFD rồi bỏ dấu kết hợp, `đ/Đ → d/D`, `ß → ss`, `æ → ae`, `ø → o`, `ł → l`; bỏ dấu nháy đơn; còn lại chỉ `[A-Za-z0-9]`, nối bằng `-` hoặc `_`; tùy chọn viết thường; độ dài tối đa 0–200 (0 là không giới hạn), cắt ở ranh giới từ nếu có. Emoji và ký hiệu bị bỏ.
- **Quyền riêng tư:** chỉ chế độ, kiểu, dấu nối, độ dài và viết thường vào URL fragment.
- **Ngoài phạm vi:** danh sách stop word cho slug.

[Điểm vào](../../../src/tools/case-converter/tool.ts) · [Logic](../../../src/tools/case-converter/case.ts) · [Kiểm thử](../../../tests/text-tools.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
