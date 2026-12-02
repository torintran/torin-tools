# JSON ↔ YAML ↔ CSV Converter

ID `json-yaml-csv-converter`. Chuyển qua lại giữa JSON, YAML và CSV ngay trên thiết bị. Nhóm: Chuyển đổi.

- **Trang riêng cho từng chiều:** `json-to-yaml`, `yaml-to-json`, `json-to-csv`, `csv-to-json`, `yaml-to-csv`, `csv-to-yaml` (khai báo `pages` trong `tool.ts`). Mỗi trang có tiêu đề, mô tả, H1 riêng, được prerender và vào sitemap. Đổi chiều hoặc bấm Đảo chiều thì chuyển sang trang tương ứng bằng `history.replaceState`, giữ nguyên dữ liệu đã nhập.
- **JSON:** `JSON.parse` / `JSON.stringify` theo [RFC 8259](https://www.rfc-editor.org/rfc/rfc8259), thụt lề 2 hoặc 4. Lỗi kèm dòng và cột lấy từ thông báo của engine. Số nguyên vượt 2^53 được cảnh báo bằng `findPrecisionLoss` của JSON Formatter.
- **YAML:** thư viện [yaml](https://eemeli.org/yaml/) 2.9.1, YAML 1.2 core schema. Nhiều document (`---`) gộp thành mảng (có cảnh báo). Anchor/alias được mở rộng, giới hạn `maxAliasCount: 1000` để chặn alias bomb. Có cảnh báo khi: mất comment; gặp `yes/no/on/off` (văn bản trong 1.2, boolean trong 1.1); gặp số có 0 đầu (`012` thành 12); gặp số nguyên lớn mất chính xác. Xuất bằng `Document#toString` với `lineWidth: 0` để không tự ngắt dòng.
- **CSV:** thư viện [Papa Parse](https://www.papaparse.com/) 5.7.1, [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180). Đọc: bỏ BOM UTF-8, tự đoán dấu phân cách trong `, ; Tab |` hoặc chọn tay, bỏ dòng trống, tùy chọn dòng tiêu đề. Tiêu đề `a.b.c` thành object lồng nhau; nếu xung đột (`a` và `a.b`) thì giữ tên phẳng. Tùy chọn nhận kiểu: `true`, `false`, `null` và số chỉ khi viết lại giống hệt (`007`, `1.50`, ID 20 chữ số vẫn là chuỗi). Ghi: object lồng nhau thành cột `a.b.c`, mảng và object rỗng thành JSON trong ô, hợp khóa theo thứ tự gặp (cảnh báo khi khác nhau), xuống dòng CRLF. Cảnh báo ô bắt đầu bằng `= + - @` (CSV injection, [OWASP](https://owasp.org/www-community/attacks/CSV_Injection)), trừ số âm/dương.
- **Chạy nền:** chuyển đổi chạy trong Worker qua `runInWorker`, dừng sau 5 giây. Giới hạn 5 MB.
- **Lỗi:** `ConvertError` mã `empty`, `tooLarge`, `json`, `yaml`, `csv`, `aliasLimit`, kèm dòng/cột khi có.
- **Quyền riêng tư:** chỉ tùy chọn (chiều, thụt lề, dấu phân cách, tiêu đề, nhận kiểu, tự chuyển) vào URL fragment; dữ liệu không vào URL hay storage.
- **Ngoài phạm vi:** TOML, XML, xuất XLSX, giữ comment YAML.

[Điểm vào](../../../src/tools/json-yaml-csv-converter/tool.ts) · [Logic](../../../src/tools/json-yaml-csv-converter/convert.ts) · [Kiểm thử](../../../tests/convert.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
