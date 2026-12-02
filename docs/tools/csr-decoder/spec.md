# CSR Decoder

ID `csr-decoder`, nhóm Converters. Tên VI: **Giải mã CSR**. Đọc yêu cầu ký chứng chỉ PKCS #10 và hiển thị subject, SAN, khóa công khai, phần mở rộng, thuộc tính và trạng thái chữ ký. Toàn bộ xử lý chạy trên thiết bị. [RFC 2986 §4](https://www.rfc-editor.org/rfc/rfc2986.html#section-4).

## Đầu vào

| Cách nhập | Quy tắc |
| --- | --- |
| Dán văn bản | Khối PEM nhãn `CERTIFICATE REQUEST` ([RFC 7468 §7](https://www.rfc-editor.org/rfc/rfc7468.html#section-7)) hoặc `NEW CERTIFICATE REQUEST` (nhãn cũ do công cụ Microsoft tạo, chế độ tương thích). Văn bản ngoài khối được bỏ qua. Không có header thì đọc toàn bộ là DER mã hóa Base64 |
| Chọn hoặc kéo thả tệp | `.csr`, `.req`, `.pem`, `.der`, `.txt`. Byte đầu `0x30` được đọc như DER, còn lại đọc như văn bản ở trên |

Giới hạn 64 KiB cho cả hai cách. Tool luôn tự giải mã khi nhập (không có công tắc Auto-convert, giống MAC lookup), theo [chuẩn giao diện](../../ui-standard.md). Lỗi hiển thị bằng `ToolError` (viền đỏ, `aria-invalid`), cảnh báo bằng `ToolWarning`. Lỗi:

- Ô trống: không báo lỗi, không hiện kết quả.
- Có khối PEM nhưng không phải CSR, ví dụ `PRIVATE KEY` hay `CERTIFICATE`: báo nhãn đã thấy.
- Base64 hoặc DER không hợp lệ: báo không đọc được CSR.

Nút **Generate example** tạo CSR RSA 2048 bằng cùng logic với [CSR Generator](../csr/spec.md); khóa riêng của ví dụ bị bỏ ngay.

## Kết quả

Thanh hành động: **Copy summary** (sao chép tóm tắt văn bản gồm subject, SAN, khóa, SHA-256, chữ ký, keyUsage/EKU), **Generate example**, **Clear**. Kết quả nằm ở khung riêng bên dưới.

| Phần | Nội dung |
| --- | --- |
| Chữ ký | `valid`, `invalid` hoặc `unsupported`. Kiểm tra bằng Web Crypto với khóa công khai trong CSR. `unsupported` khi trình duyệt không có thuật toán, ví dụ DSA, Ed448, secp256k1, hoặc không có `crypto.subtle` |
| Subject | Từng thuộc tính theo thứ tự RDN, nhãn ngắn (CN, O, OU, L, ST, C, E, DC, serialNumber, street…) hoặc OID. Nút sao chép DN dạng `CN=…, O=…` |
| SAN | DNS, IP (v4/v6), email, URI, UPN, directory name, registered ID. Nút sao chép danh sách tên, mỗi dòng một tên |
| Khóa công khai | Thuật toán (RSA, RSA-PSS, EC, Ed25519, Ed448, DSA…), độ dài RSA hoặc đường cong EC, SHA-256 của SubjectPublicKeyInfo dạng hex có dấu `:` |
| Thuật toán chữ ký | Tên theo OpenSSL, ví dụ `sha256WithRSAEncryption`, `ecdsa-with-SHA384`, `RSASSA-PSS (SHA-256)` |
| Phần mở rộng | keyUsage, extendedKeyUsage, basicConstraints đọc ra giá trị. Phần mở rộng khác hiện tên hoặc OID. Đánh dấu `Critical` |
| Thuộc tính | `challengePassword` chỉ báo có mặt, không hiện giá trị. Thuộc tính chuỗi như `unstructuredName` hiện giá trị |

SHA-256 khóa công khai khớp lệnh `openssl req -in request.csr -pubkey -noout | openssl pkey -pubin -outform DER | sha256sum`, dùng để đối chiếu CSR với khóa riêng hoặc chứng chỉ đã cấp.

### Cảnh báo (quy tắc Torin)

| Cảnh báo | Điều kiện | Cơ sở |
| --- | --- | --- |
| Hash yếu | Chữ ký dùng MD5, MD2 hoặc SHA-1 | [CA/B Forum TLS BR §7.1.3.2](https://cabforum.org/working-groups/server/baseline-requirements/requirements/) |
| Khóa RSA nhỏ | Mô-đun < 2048 bit | CA/B Forum TLS BR §6.1.5 |
| Không có SAN | CSR không yêu cầu SAN | [RFC 6125 §6.4.4](https://www.rfc-editor.org/rfc/rfc6125.html#section-6.4.4), [RFC 9525 §6.3](https://www.rfc-editor.org/rfc/rfc9525.html#section-6.3) |

Chữ ký hợp lệ chỉ chứng minh người gửi giữ khóa riêng tương ứng. Công cụ không xác nhận subject hay quyền sở hữu tên miền.

## Dữ liệu

Đầu vào và kết quả chỉ nằm trong bộ nhớ của tool. Lịch sử chỉ ghi hành động `decode`, không ghi nội dung. Không có kết nối ngoài. [Quyền riêng tư](../../privacy.md).

## Mã và kiểm tra

[Giao diện](../../../src/tools/csr-decoder/view.tsx) · [Logic đọc CSR](../../../src/tools/csr-decoder/inspect.ts) · [Unit test](../../../tests/csr.test.ts) · [Fixture](../../../tests/fixtures/csr/README.md) · [Hồ sơ ban đầu](archive/2026-12-02-initial.md).
