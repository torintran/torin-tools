# Color Converter

ID `color-converter`. Đổi màu CSS giữa các định dạng và kiểm tra độ tương phản. Nhóm: Chuyển đổi.

- **Đọc:** cú pháp [CSS Color Module Level 4](https://www.w3.org/TR/css-color-4/): `#RGB`, `#RGBA`, `#RRGGBB`, `#RRGGBBAA`; `rgb()`/`rgba()`, `hsl()`/`hsla()` dạng dấu phẩy hoặc dấu cách, số hoặc %, alpha sau `/`; `hwb()`; `oklch()` và `oklab()`; góc `deg`, `rad`, `grad`, `turn`; `none`; 148 tên màu và `transparent`.
- **Chuyển đổi:** công thức HSL/HWB của CSS Color 4; OKLab/OKLCH theo ma trận của Björn Ottosson (dùng trong CSS Color 4). Mọi giá trị ở sRGB; màu ngoài gamut (thường từ OKLCH) được cắt từng kênh về 0–1 và có cảnh báo.
- **Xuất:** HEX (8 ký tự khi alpha < 1), `rgb()`, `hsl()`, `hwb()`, `oklch()` theo cú pháp dấu cách hiện đại; hue của màu xám là `none`. CMYK là công thức đơn giản không có color profile (ghi rõ là xấp xỉ). Nút Copy CSS chép các dòng `color: …;`.
- **Bộ chọn màu:** Mantine `ColorPicker` dạng HEXA, đồng bộ hai chiều với ô nhập.
- **Độ tương phản:** công thức [WCAG 2.2](https://www.w3.org/TR/WCAG22/#dfn-contrast-ratio) với nền trắng và đen: ≥ 7 AAA, ≥ 4,5 AA, ≥ 3 AA chữ lớn. Bỏ qua alpha (có ghi chú). Mẫu chữ được vẽ bằng SVG.
- **Quyền riêng tư:** màu không vào URL hay storage.
- **Ngoài phạm vi:** bảng màu và sắc độ, mô phỏng mù màu, Display P3.

[Điểm vào](../../../src/tools/color-converter/tool.ts) · [Logic](../../../src/tools/color-converter/color.ts) · [Kiểm thử](../../../tests/number-color-qr.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
