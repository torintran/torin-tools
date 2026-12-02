# Password Generator

ID `password-generator`. Tạo mật khẩu và secret ngẫu nhiên ngay trên trình duyệt. Nhóm: custom Torin trên API chuẩn.

- **Nguồn ngẫu nhiên:** `crypto.getRandomValues` ([W3C Web Cryptography](https://www.w3.org/TR/WebCryptoAPI/#Crypto-method-getRandomValues)). Chọn chỉ số bằng rejection sampling trên số 32 bit để không lệch modulo; xáo trộn Fisher–Yates bằng cùng nguồn (`src/shared/secure-random.ts`).
- **Mật khẩu:** độ dài 4–128, 1–100 mật khẩu; nhóm ký tự chữ thường, chữ hoa, số, ký hiệu (mặc định `!#$%&*+-=?@^_~.,:;()[]{}<>/|`, sửa được, bỏ khoảng trắng và ký tự trùng); tùy chọn bỏ ký tự dễ nhầm `Il1|O0o`; tùy chọn bắt buộc mỗi nhóm đã chọn có ít nhất một ký tự (chọn một ký tự mỗi nhóm, phần còn lại từ toàn bộ tập, rồi xáo trộn).
- **Secret / API key:** hex hoặc Base64url từ 8–256 byte ngẫu nhiên, hoặc 8–256 ký tự `[A-Za-z0-9]`.
- **Entropy:** độ dài × log2(số ký tự trong tập); với secret: số byte × 8 hoặc độ dài × log2(62). Mức: < 50 bit Yếu, < 70 Trung bình, < 100 Mạnh, còn lại Rất mạnh. Khi bắt buộc mỗi nhóm, entropy thật thấp hơn một chút so với con số hiển thị.
- **Lỗi:** `PasswordError` mã `noSets`, `tooShort`, `length`.
- **Quyền riêng tư:** chỉ cài đặt (độ dài, số lượng, nhóm ký tự, định dạng) vào URL fragment; mật khẩu và bộ ký hiệu tùy chỉnh không vào URL hay storage.
- **Ngoài phạm vi:** passphrase theo danh sách từ (cần kiểm tra giấy phép danh sách), kiểm tra mật khẩu do người dùng nhập.

[Điểm vào](../../../src/tools/password-generator/tool.ts) · [Logic](../../../src/tools/password-generator/generate.ts) · [Kiểm thử](../../../tests/password.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
