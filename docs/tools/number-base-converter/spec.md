# Number Base Converter

ID `number-base-converter`. Đổi số nguyên giữa các cơ số 2–36. Nhóm: Chuyển đổi.

- **Đọc:** `BigInt`, tối đa 4.096 chữ số. Dấu `+`/`-` ở đầu; tiền tố `0x`, `0o`, `0b` (theo cú pháp số của [ECMAScript §12.9.3](https://tc39.es/ecma262/#sec-literals-numeric-literals)) xác định cơ số khi chọn Tự nhận, không có tiền tố thì là thập phân; khi chọn cơ số cụ thể, tiền tố khớp với cơ số đó vẫn được nhận. Bỏ qua `_` và dấu cách giữa chữ số; chữ cái không phân biệt hoa thường.
- **Lỗi:** `BaseInputError` mã `empty`, `tooLong`, `digit` (kèm ký tự và vị trí, đếm từ 1), `fraction` (gặp `.` hoặc `,`), `base`.
- **Xuất:** nhị phân, bát phân, thập phân, thập lục phân (chữ hoa) và một cơ số tùy chọn 2–36. Tùy chọn nhóm chữ số: nhị phân 4, bát phân 3, thập phân 3, hex 2.
- **Bù hai:** với số âm, hiện nhị phân và hex ở độ rộng 8/16/32/64/128 bit; số không vừa (nhỏ hơn −2^(n−1) hoặc lớn hơn 2^n − 1) thì cảnh báo thay vì cắt bit.
- **Quyền riêng tư:** chỉ cơ số đầu vào, cơ số tùy chọn, độ rộng và nhóm chữ số vào URL fragment.
- **Ngoài phạm vi:** phần thập phân, số thực IEEE 754, đổi endianness.

[Điểm vào](../../../src/tools/number-base-converter/tool.ts) · [Logic](../../../src/tools/number-base-converter/base.ts) · [Kiểm thử](../../../tests/number-color-qr.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
