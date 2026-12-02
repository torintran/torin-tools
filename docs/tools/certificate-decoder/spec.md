# X.509 Certificate Decoder

ID `certificate-decoder`. Giải mã chứng chỉ X.509 v1–v3 và chuỗi chứng chỉ ngay trên thiết bị. Nhóm: chuẩn đã công bố.

- **Đầu vào:** PEM (`CERTIFICATE`, `TRUSTED CERTIFICATE`, `X509 CERTIFICATE`; nhiều khối = chuỗi), Base64 không header, hoặc tệp DER/PEM (`.pem .crt .cer .der`). Tối đa 512 KiB và 20 chứng chỉ. Khối `PRIVATE KEY` bị từ chối mà không đọc nội dung; khối CSR được chỉ sang CSR Decoder.
- **Hiển thị:** subject (từng RDN), issuer, serial (hex, bỏ byte 0 đầu), phiên bản, thời hạn (UTC), trạng thái còn hạn / hết hạn / chưa hiệu lực và số ngày còn lại; SAN; thuật toán, độ dài hoặc curve của khóa; thuật toán chữ ký; fingerprint SHA-256 và SHA-1 của DER; basicConstraints, keyUsage, extendedKeyUsage, SKI, AKI, AIA (OCSP, caIssuers), CRL distribution points, certificatePolicies, extension khác theo OID, cờ critical. [RFC 5280 §4.1, §4.2](https://www.rfc-editor.org/rfc/rfc5280.html#section-4.1).
- **Chuỗi:** với mỗi chứng chỉ có chứng chỉ kế tiếp, kiểm tra issuer DN = subject DN kế tiếp, rồi xác minh chữ ký bằng khóa công khai của chứng chỉ đó (Web Crypto qua `@peculiar/x509`). Chứng chỉ cuối danh sách tự phát hành được kiểm bằng chính khóa của nó. Đây không phải xác thực đường dẫn đầy đủ theo RFC 5280 §6: không kiểm tra trust anchor, ràng buộc tên, chính sách hay thu hồi.
- **Cảnh báo:** ký bằng SHA-1/MD5 (trừ chứng chỉ tự phát hành), RSA dưới 2048 bit, hết hạn trong 30 ngày.
- **Không kết nối mạng:** URL OCSP/CRL/caIssuers chỉ hiển thị.
- **Ngoài phạm vi:** PKCS #7 (`.p7b`), so khớp private key, OCSP/CRL.

[Điểm vào](../../../src/tools/certificate-decoder/tool.ts) · [Logic](../../../src/tools/certificate-decoder/inspect.ts) · [Kiểm thử](../../../tests/certificate.test.ts) · [Fixture](../../../tests/fixtures/x509/README.md) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
