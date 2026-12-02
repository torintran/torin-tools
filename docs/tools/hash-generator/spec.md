# Hash Generator

ID `hash-generator`. Tính mã hash và HMAC của văn bản, byte (hex/Base64) hoặc tệp ngay trên thiết bị, và đối chiếu với checksum được công bố. Nhóm: chuẩn đã công bố.

- **Thuật toán:** MD5 ([RFC 1321](https://www.rfc-editor.org/rfc/rfc1321.html)), SHA-1, SHA-224, SHA-256, SHA-384, SHA-512 ([FIPS 180-4](https://csrc.nist.gov/pubs/fips/180-4/upd1/final)), SHA3-256, SHA3-512 ([FIPS 202](https://csrc.nist.gov/pubs/fips/202/final)). HMAC theo [RFC 2104](https://www.rfc-editor.org/rfc/rfc2104.html) với cùng các hàm băm. Cài đặt dùng `@noble/hashes` 2.4.0 (MIT, đã được audit), ghim phiên bản.
- **Đầu vào:** văn bản được mã hóa UTF-8 đúng như nhập, kể cả xuống dòng (có cảnh báo khi dữ liệu kết thúc bằng xuống dòng); hex (bỏ qua khoảng trắng và tiền tố `0x`, số ký tự phải chẵn); Base64 chuẩn hoặc URL-safe, có hoặc không padding. Khóa HMAC nhận cùng ba kiểu. Văn bản tối đa 2.000.000 ký tự.
- **Tệp:** đọc theo khối 4 MiB, cập nhật mọi hàm băm trên cùng khối, nhường luồng giao diện giữa các khối, có thanh tiến độ và nút hủy. Không giới hạn kích thước ngoài giới hạn của trình duyệt.
- **Đầu ra:** hex chữ thường, hex chữ hoa hoặc Base64 chuẩn. Hiện cùng lúc mọi thuật toán; mỗi dòng có nút sao chép, MD5/SHA-1 gắn nhãn "Không an toàn".
- **So sánh checksum:** chấp nhận hex (không phân biệt hoa thường, bỏ khoảng trắng, `0x`) và Base64 chuẩn hoặc URL-safe không padding; đánh dấu dòng khớp.
- **Lỗi:** `HashInputError` với mã `hex`/`base64` và trường `input`/`key`; tệp không đọc được báo riêng.
- **Tùy chọn trên URL:** `mode`, `source`, `encoding`, `keyEncoding`, `format`, `auto`. Dữ liệu, khóa và checksum không bao giờ vào URL hay storage.
- **Ngoài phạm vi:** bcrypt/scrypt/argon2 (băm mật khẩu cần tham số chi phí), CRC32, BLAKE.

[Điểm vào](../../../src/tools/hash-generator/tool.ts) · [Logic](../../../src/tools/hash-generator/hash.ts) · [Kiểm thử](../../../tests/hash.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
