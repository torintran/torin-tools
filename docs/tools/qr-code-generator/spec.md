# QR Code Generator

ID `qr-code-generator`. Tạo mã QR ngay trên thiết bị. Nhóm: Sinh mã.

- **Mã hóa:** thư viện [uqr](https://github.com/unjs/uqr) 0.1.3 theo ISO/IEC 18004; văn bản UTF-8 ở byte mode (uqr tự chọn numeric/alphanumeric khi được, chỉ làm mã nhỏ hơn). Phiên bản 1–40 tự chọn nhỏ nhất.
- **Giới hạn:** byte UTF-8 của văn bản so với dung lượng byte mode của phiên bản 40: L 2.953, M 2.331, Q 1.663, H 1.273. Quá giới hạn thì báo số byte và gợi ý hạ mức sửa lỗi.
- **Tùy chọn:** mức sửa lỗi L/M/Q/H (mặc định M), kích thước 64–2048 px, viền trắng 0–16 module (mặc định 4 theo chuẩn), màu mã và màu nền (màu CSS không trong suốt, đọc bằng parser của Color Converter).
- **Cảnh báo:** viền dưới 4 module; tương phản giữa hai màu dưới 4:1; mã sáng hơn nền (đảo màu).
- **Xuất:** xem trước bằng SVG inline; tải PNG (vẽ canvas, mỗi module làm tròn về pixel nguyên), tải SVG (một `path`, `shape-rendering="crispEdges"`), copy ảnh PNG qua `ClipboardItem` khi trình duyệt hỗ trợ.
- **Quyền riêng tư:** chỉ mức sửa lỗi, kích thước và viền vào URL fragment; nội dung và màu không vào URL hay storage. Không gọi dịch vụ QR bên ngoài.
- **Ngoài phạm vi:** mẫu Wi-Fi, vCard, email, SMS; chèn logo; đọc QR từ ảnh hoặc camera.

[Điểm vào](../../../src/tools/qr-code-generator/tool.ts) · [Logic](../../../src/tools/qr-code-generator/qr.ts) · [Kiểm thử](../../../tests/number-color-qr.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
