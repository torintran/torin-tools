# Công cụ nhanh (quick tools)

Các công cụ dưới đây dùng chung một khung giao diện, nên chung một hồ sơ. Mỗi công cụ là danh sách chế độ khai báo trong `modes.ts`: các ô nhập, hàm `run`, kết quả. Khung ở [`src/shared/quick-tool`](../../../src/shared/quick-tool/types.ts) vẽ biểu mẫu, kết quả, nút sao chép, ví dụ, lỗi và lịch sử.

Mỗi chế độ có trang riêng: chế độ trùng ID công cụ ở `/<công-cụ>/`, chế độ khác ở `/<chế-độ>/`. Tên và mô tả hai ngôn ngữ nằm trong [`entries.ts`](../../../src/i18n/messages/entries.ts). Đổi chế độ thì đổi trang và giữ nguyên dữ liệu ở các ô trùng ID.

| Công cụ | ID | Trang khác |
| --- | --- | --- |
| [Aspect Ratio Calculator](../../../src/tools/aspect-ratio-calculator/modes.ts) | `aspect-ratio-calculator` | `print-size-calculator`, `px-to-rem-converter`, `pixel-density-calculator` |
| [BMI Calculator](../../../src/tools/bmi-calculator/modes.ts) | `bmi-calculator` | `calorie-calculator`, `running-pace-calculator` |
| [Chmod Calculator](../../../src/tools/chmod-calculator/modes.ts) | `chmod-calculator` | – |
| [Date Difference Calculator](../../../src/tools/date-difference-calculator/modes.ts) | `date-difference-calculator` | `add-days-calculator`, `age-calculator`, `working-days-calculator`, `week-number-calculator`, `time-duration-calculator` |
| [Fancy Text Generator](../../../src/tools/fancy-text-generator/modes.ts) | `fancy-text-generator` | `bold-text-generator`, `italic-text-generator`, `cursive-text-generator`, `bubble-text-generator`, `small-caps-generator`, `strikethrough-text-generator`, `upside-down-text-generator`, `fancy-text-to-plain-text` |
| [Find and Replace Text](../../../src/tools/find-and-replace/modes.ts) | `find-and-replace` | – |
| [Fuel Cost Calculator](../../../src/tools/fuel-cost-calculator/modes.ts) | `fuel-cost-calculator` | `electricity-cost-calculator` |
| [Git Branch Name Generator](../../../src/tools/git-branch-name-generator/modes.ts) | `git-branch-name-generator` | `conventional-commit-generator`, `github-url-parser` |
| [HTTP Status Codes](../../../src/tools/http-status-codes/modes.ts) | `http-status-codes` | `http-headers`, `mime-types`, `ascii-table` |
| [JSON Validator](../../../src/tools/json-validator/modes.ts) | `json-validator` | `json-minifier`, `json-sort-keys`, `json-flatten`, `json-unflatten`, `json-diff`, `json-to-typescript`, `json-schema-generator`, `json-to-sql`, `csv-to-sql` |
| [Loan / EMI Calculator](../../../src/tools/loan-calculator/modes.ts) | `loan-calculator` | `mortgage-calculator`, `compound-interest-calculator`, `simple-interest-calculator`, `investment-calculator`, `savings-goal-calculator`, `cagr-calculator`, `inflation-calculator`, `rule-of-72-calculator` |
| [Lorem Ipsum Generator](../../../src/tools/lorem-ipsum-generator/modes.ts) | `lorem-ipsum-generator` | – |
| [Percentage Calculator](../../../src/tools/percentage-calculator/modes.ts) | `percentage-calculator` | `percentage-change-calculator`, `discount-calculator`, `tip-calculator`, `vat-calculator`, `unit-price-calculator` |
| [Profit Margin Calculator](../../../src/tools/profit-margin-calculator/modes.ts) | `profit-margin-calculator` | `markup-calculator`, `break-even-calculator`, `roi-calculator`, `roas-calculator`, `cpm-calculator`, `cpc-calculator`, `ctr-calculator`, `conversion-rate-calculator`, `commission-calculator`, `salary-calculator`, `freelance-rate-calculator` |
| [Random String Generator](../../../src/tools/random-string-generator/modes.ts) | `random-string-generator` | `nanoid-generator`, `random-hex-generator`, `random-base64-generator`, `secret-key-generator`, `pin-generator`, `random-number-generator`, `random-picker`, `dice-roller`, `coin-flip`, `random-color-generator` |
| [SemVer Calculator](../../../src/tools/semver-calculator/modes.ts) | `semver-calculator` | – |
| [SQL IN Clause Generator](../../../src/tools/sql-in-clause-generator/modes.ts) | `sql-in-clause-generator` | `sql-minifier` |
| [Statistics Calculator](../../../src/tools/statistics-calculator/modes.ts) | `statistics-calculator` | `weighted-average-calculator`, `fraction-calculator`, `ratio-calculator`, `gcd-lcm-calculator`, `prime-number-checker`, `factorial-calculator`, `exponent-calculator`, `logarithm-calculator`, `modulo-calculator`, `quadratic-equation-solver`, `roman-numeral-converter`, `number-to-words` |
| [Subnet Calculator](../../../src/tools/subnet-calculator/modes.ts) | `subnet-calculator` | `subnet-splitter`, `ip-range-to-cidr`, `ip-address-converter`, `ipv6-calculator` |
| [Text Cleaner](../../../src/tools/text-cleaner/modes.ts) | `text-cleaner` | `sort-lines`, `remove-duplicate-lines`, `remove-empty-lines`, `remove-extra-spaces`, `trim-whitespace`, `reverse-lines`, `shuffle-lines`, `line-numbers`, `smart-quotes-to-straight`, `strip-html-tags` |
| [Text Encoder / Decoder](../../../src/tools/text-encoder/modes.ts) | `text-encoder` | `text-to-hex`, `hex-to-text`, `text-to-binary`, `binary-to-text`, `text-to-octal`, `octal-to-text`, `text-to-ascii`, `ascii-to-text`, `text-to-unicode`, `unicode-to-text`, `base32-encoder`, `base32-decoder`, `unicode-escape`, `unicode-unescape`, `json-escape`, `json-unescape`, `regex-escape`, `rot13`, `morse-code-translator`, `morse-code-decoder` |
| [Text Extractor](../../../src/tools/text-extractor/modes.ts) | `text-extractor` | `extract-emails`, `extract-urls`, `extract-phone-numbers`, `extract-numbers`, `extract-hashtags`, `extract-mentions` |
| [Unicode Character Inspector](../../../src/tools/unicode-inspector/modes.ts) | `unicode-inspector` | `whitespace-visualizer` |
| [Unit Converter](../../../src/tools/unit-converter/modes.ts) | `unit-converter` | `length-converter`, `weight-converter`, `area-converter`, `volume-converter`, `speed-converter`, `data-size-converter`, `time-converter`, `pressure-converter`, `energy-converter`, `power-converter`, `angle-converter` |
| [URL Parser](../../../src/tools/url-parser/modes.ts) | `url-parser` | `query-string-parser`, `query-string-builder`, `url-cleaner`, `utm-builder` |
| [Word Counter](../../../src/tools/word-counter/modes.ts) | `word-counter` | `character-counter`, `line-counter`, `sentence-counter`, `paragraph-counter`, `reading-time-calculator`, `duplicate-word-finder`, `repeated-phrase-finder` |

## Quy tắc chung

- Ô bắt buộc còn trống thì chưa có kết quả và không báo lỗi. Số ngoài khoảng `min`–`max` báo tên ô và giới hạn.
- Máy tính: ô nhập bên trái, kết quả chính lớn bên phải, các số phụ bên dưới, bảng theo năm nếu có. Công cụ văn bản dùng `.editors`.
- Công cụ tạo ngẫu nhiên (`generate`) có kết quả ngay khi mở và dùng `crypto.getRandomValues`, loại bỏ lệch modulo.
- Văn bản tối đa 500.000 ký tự; bảng hiện 500 dòng đầu, nút sao chép lấy đủ.
- Mọi phép tính chạy trên trình duyệt. URL chỉ chứa ID trang, không chứa dữ liệu nhập.

## Quy ước tính

- **Khoản vay, lãi kép:** kỳ hạn tháng, lãi suất năm chia 12. Không gồm phí, thuế thu nhập hay lãi thả nổi.
- **Ngày:** ngày lịch Gregorian, không theo múi giờ. Cộng tháng vào ngày cuối tháng thì lùi về ngày cuối tháng đích (31/01 + 1 tháng = 28 hoặc 29/02); người sinh 29/02 tròn tuổi ngày 28/02 ở năm không nhuận.
- **Thống kê:** tứ phân vị nội suy tuyến tính (như `QUARTILE.INC`); hiện cả độ lệch chuẩn mẫu và tổng thể.
- **Subnet:** /31 có 2 địa chỉ dùng được, /32 có 1.
- **JSON sang SQL, CSV sang SQL:** nháy đơn được nhân đôi, tên cột được bọc theo hệ quản trị. Kết quả dùng để nạp dữ liệu, không thay cho truy vấn có tham số.
- **BMI, calo:** chỉ cho người lớn, là ước tính, không phải chẩn đoán.
- **ROT13, Base32, Morse:** là mã hóa ký tự, không bảo mật.

[Kiểm thử logic](../../../tests/quick-tools.test.ts) · [Kiểm thử trình duyệt](../../../tests/browser/quick-tools.spec.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-22-initial.md).
