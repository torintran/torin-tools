# Regex Tester

ID `regex-tester`. Kiểm tra biểu thức chính quy JavaScript ngay trên trình duyệt. Nhóm: Văn bản.

- **Engine:** `RegExp` của trình duyệt theo [ECMAScript 2025 §22.2](https://tc39.es/ecma262/#sec-regexp-regular-expression-objects), nên kết quả giống code JavaScript chạy trên cùng trình duyệt. Không giả lập PCRE, Python hay Go; phần ghi chú kỹ thuật nêu các khác biệt chính (atomic group, possessive quantifier, cờ nội tuyến).
- **Cờ:** `g i m s u v y d`, chỉ hiện cờ mà trình duyệt hỗ trợ. `u` và `v` loại trừ nhau: bật cờ này thì tắt cờ kia.
- **Tìm:** không có `g` thì chỉ lấy kết quả đầu tiên như `RegExp.prototype.exec`; có `g` thì dùng `String.prototype.matchAll`, nên match độ dài 0 tự tiến lên (theo code point khi có `u`/`v`) và không lặp vô hạn. Liệt kê tối đa 1.000 kết quả, bảng hiện 200 dòng đầu.
- **Nhóm:** vị trí lấy từ cờ `d` (luôn bật nội bộ, không đổi kết quả khớp). Tên nhóm lấy bằng cách quét pattern theo thứ tự dấu `(` mở nhóm bắt, bỏ qua ký tự escape, lớp ký tự và lookaround.
- **Thay thế:** `String.prototype.replace` với cú pháp `$1`, `$<name>`, `$&`, `` $` ``, `$'`, `$$`; có `g` thì thay tất cả.
- **Chống treo:** so khớp chạy trong Worker (`src/shared/run-in-worker.ts`). Quá 1 giây thì Worker bị `terminate()` và hiện lỗi; lần chạy sau tạo Worker mới. Mỗi lần gõ mới hủy lần chạy cũ. Lỗi cú pháp được kiểm ngay trên trang (biên dịch không chạy so khớp nên không treo) và hiện lý do của engine.
- **Giới hạn:** pattern 5.000 ký tự, văn bản 500.000 ký tự.
- **Quyền riêng tư:** chỉ chế độ và cờ vào URL fragment (`#mode=replace&flags=gi`); pattern, văn bản và chuỗi thay thế không vào URL hay storage.
- **Ngoài phạm vi:** giải thích pattern bằng lời, chuyển sang cú pháp PCRE/Python/Go.

[Điểm vào](../../../src/tools/regex-tester/tool.ts) · [Logic](../../../src/tools/regex-tester/regex.ts) · [Kiểm thử](../../../tests/regex.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
