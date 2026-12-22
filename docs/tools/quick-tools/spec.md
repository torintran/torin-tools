# Công cụ nhanh (quick tools)

Các công cụ dưới đây dùng chung một khung giao diện, nên chung một hồ sơ. Mỗi công cụ là danh sách chế độ khai báo trong `modes.ts`: các ô nhập, hàm `run`, kết quả. Khung ở [`src/shared/quick-tool`](../../../src/shared/quick-tool/types.ts) vẽ biểu mẫu, kết quả, nút sao chép, ví dụ, lỗi và lịch sử.

Mỗi chế độ có trang riêng: chế độ trùng ID công cụ ở `/<công-cụ>/`, chế độ khác ở `/<chế-độ>/`. Tên và mô tả hai ngôn ngữ nằm trong [`entries.ts`](../../../src/i18n/messages/entries.ts). Đổi chế độ thì đổi trang và giữ nguyên dữ liệu ở các ô trùng ID.

| Công cụ | ID | Trang khác |
| --- | --- | --- |
| [.gitignore Generator](../../../src/tools/gitignore-generator/modes.ts) | `gitignore-generator` | – |
| [Add Watermark to PDF](../../../src/tools/watermark-pdf/modes.ts) | `watermark-pdf` | `add-page-numbers-to-pdf`, `add-header-footer-to-pdf`, `bates-numbering` |
| [Aspect Ratio Calculator](../../../src/tools/aspect-ratio-calculator/modes.ts) | `aspect-ratio-calculator` | `print-size-calculator`, `px-to-rem-converter`, `pixel-density-calculator` |
| [Audio Converter](../../../src/tools/audio-converter/modes.ts) | `audio-converter` | `wav-to-mp3`, `mp3-to-wav`, `m4a-to-mp3`, `ogg-to-mp3`, `flac-to-mp3`, `video-to-mp3`, `compress-audio` |
| [Audio Inspector](../../../src/tools/audio-inspector/modes.ts) | `audio-inspector` | `waveform-generator`, `spectrogram-generator` |
| [Audio Trimmer](../../../src/tools/audio-trimmer/modes.ts) | `audio-trimmer` | `audio-joiner`, `audio-fade`, `remove-silence`, `reverse-audio`, `audio-looper` |
| [Barcode Generator](../../../src/tools/barcode-generator/modes.ts) | `barcode-generator` | `ean-barcode-generator`, `upc-barcode-generator` |
| [BMI Calculator](../../../src/tools/bmi-calculator/modes.ts) | `bmi-calculator` | `calorie-calculator`, `running-pace-calculator` |
| [Browser Mockup Generator](../../../src/tools/screenshot-mockup/modes.ts) | `screenshot-mockup` | `macos-window-mockup`, `windows-window-mockup`, `phone-mockup`, `laptop-mockup`, `screenshot-background` |
| [Chmod Calculator](../../../src/tools/chmod-calculator/modes.ts) | `chmod-calculator` | – |
| [Color Palette Generator](../../../src/tools/color-palette-generator/modes.ts) | `color-palette-generator` | `contrast-checker`, `tint-shade-generator`, `color-blindness-simulator` |
| [Compare Two Images](../../../src/tools/image-compare/modes.ts) | `image-compare` | – |
| [Compress PDF](../../../src/tools/compress-pdf/modes.ts) | `compress-pdf` | `grayscale-pdf` |
| [CSS Box Shadow Generator](../../../src/tools/box-shadow-generator/modes.ts) | `box-shadow-generator` | `text-shadow-generator`, `neumorphism-generator`, `glassmorphism-generator`, `neo-brutalism-generator`, `css-button-generator`, `border-radius-generator`, `css-blob-generator` |
| [CSS Gradient Generator](../../../src/tools/css-gradient-generator/modes.ts) | `css-gradient-generator` | `mesh-gradient-generator`, `css-pattern-generator`, `noise-texture-generator`, `wave-generator` |
| [CSV Cleaner](../../../src/tools/csv-cleaner/modes.ts) | `csv-cleaner` | `csv-analyzer`, `csv-validator`, `csv-duplicate-finder`, `csv-missing-values`, `csv-sort-filter`, `csv-split-column`, `csv-merge-columns`, `csv-delimiter-converter`, `csv-to-tsv`, `tsv-to-csv`, `csv-to-markdown-table`, `csv-chart-maker` |
| [cURL Converter](../../../src/tools/curl-converter/modes.ts) | `curl-converter` | `curl-to-fetch`, `curl-to-axios`, `curl-to-python`, `curl-to-httpie`, `curl-command-generator` |
| [Date Difference Calculator](../../../src/tools/date-difference-calculator/modes.ts) | `date-difference-calculator` | `add-days-calculator`, `age-calculator`, `working-days-calculator`, `week-number-calculator`, `time-duration-calculator` |
| [Encrypt File](../../../src/tools/encrypt-file/modes.ts) | `encrypt-file` | `decrypt-file` |
| [Encrypt Text](../../../src/tools/encrypt-text/modes.ts) | `encrypt-text` | `decrypt-text` |
| [EXIF Viewer](../../../src/tools/exif-viewer/modes.ts) | `exif-viewer` | `remove-exif-data`, `image-dimensions-checker` |
| [Fancy Text Generator](../../../src/tools/fancy-text-generator/modes.ts) | `fancy-text-generator` | `bold-text-generator`, `italic-text-generator`, `cursive-text-generator`, `bubble-text-generator`, `small-caps-generator`, `strikethrough-text-generator`, `upside-down-text-generator`, `fancy-text-to-plain-text` |
| [Favicon Generator](../../../src/tools/favicon-generator/modes.ts) | `favicon-generator` | `image-to-ico`, `app-icon-generator` |
| [File Type Checker](../../../src/tools/file-inspector/modes.ts) | `file-inspector` | `hex-viewer`, `duplicate-file-finder`, `compare-files`, `file-size-analyzer`, `folder-inspector` |
| [Find and Replace Text](../../../src/tools/find-and-replace/modes.ts) | `find-and-replace` | – |
| [Font Inspector](../../../src/tools/font-inspector/modes.ts) | `font-inspector` | `font-previewer` |
| [Fuel Cost Calculator](../../../src/tools/fuel-cost-calculator/modes.ts) | `fuel-cost-calculator` | `electricity-cost-calculator` |
| [GIF Maker](../../../src/tools/gif-maker/modes.ts) | `gif-maker` | `gif-to-frames`, `reverse-gif`, `change-gif-speed` |
| [Git Branch Name Generator](../../../src/tools/git-branch-name-generator/modes.ts) | `git-branch-name-generator` | `conventional-commit-generator`, `github-url-parser` |
| [HTML Formatter](../../../src/tools/html-formatter/modes.ts) | `html-formatter` | `html-minifier`, `css-formatter`, `css-minifier`, `javascript-formatter`, `xml-formatter`, `xml-minifier`, `xml-validator`, `yaml-formatter` |
| [HTML Playground](../../../src/tools/html-playground/view.tsx) | `html-playground` | `css-playground` |
| [HTTP Status Codes](../../../src/tools/http-status-codes/modes.ts) | `http-status-codes` | `http-headers`, `mime-types`, `ascii-table` |
| [Image Color Extractor](../../../src/tools/image-color-extractor/modes.ts) | `image-color-extractor` | `image-to-ascii-art` |
| [Image Compressor](../../../src/tools/image-compressor/modes.ts) | `image-compressor` | `compress-jpg`, `compress-png`, `compress-webp`, `compress-image-to-size` |
| [Image Converter](../../../src/tools/image-converter/modes.ts) | `image-converter` | `png-to-jpg`, `jpg-to-png`, `webp-to-png`, `webp-to-jpg`, `png-to-webp`, `jpg-to-webp`, `avif-to-jpg`, `avif-to-png`, `bmp-to-png`, `bmp-to-jpg`, `gif-to-png`, `gif-to-jpg`, `svg-to-jpg`, `png-to-bmp`, `image-to-base64` |
| [Image Cropper](../../../src/tools/image-cropper/modes.ts) | `image-cropper` | `rotate-image`, `flip-image`, `circle-crop-image`, `round-image-corners`, `add-border-to-image`, `square-image`, `trim-image` |
| [Image Resizer](../../../src/tools/image-resizer/modes.ts) | `image-resizer` | `resize-image-by-percentage`, `social-media-image-resizer`, `instagram-image-resizer`, `youtube-thumbnail-resizer` |
| [Image to PDF Converter](../../../src/tools/image-to-pdf/modes.ts) | `image-to-pdf` | `jpg-to-pdf`, `png-to-pdf` |
| [Invoice Generator](../../../src/tools/invoice-generator/view.tsx) | `invoice-generator` | `quote-generator`, `receipt-generator`, `purchase-order-generator`, `proforma-invoice-generator`, `credit-note-generator`, `packing-slip-generator`, `bill-generator`, `expense-report-generator` |
| [JSON Validator](../../../src/tools/json-validator/modes.ts) | `json-validator` | `json-minifier`, `json-sort-keys`, `json-flatten`, `json-unflatten`, `json-diff`, `json-to-typescript`, `json-schema-generator`, `json-to-sql`, `csv-to-sql`, `json-viewer`, `jsonpath-tester` |
| [Key Pair Generator](../../../src/tools/key-pair-generator/modes.ts) | `key-pair-generator` | `rsa-key-generator`, `ssh-key-generator` |
| [Keyboard Tester](../../../src/tools/keyboard-tester/view.tsx) | `keyboard-tester` | – |
| [Loan / EMI Calculator](../../../src/tools/loan-calculator/modes.ts) | `loan-calculator` | `mortgage-calculator`, `compound-interest-calculator`, `simple-interest-calculator`, `investment-calculator`, `savings-goal-calculator`, `cagr-calculator`, `inflation-calculator`, `rule-of-72-calculator` |
| [Lorem Ipsum Generator](../../../src/tools/lorem-ipsum-generator/modes.ts) | `lorem-ipsum-generator` | – |
| [Markdown Preview](../../../src/tools/markdown-preview/modes.ts) | `markdown-preview` | `markdown-to-html`, `html-to-markdown`, `markdown-table-of-contents`, `markdown-link-extractor`, `markdown-formatter` |
| [Merge Images](../../../src/tools/merge-images/modes.ts) | `merge-images` | `split-image`, `contact-sheet-maker`, `sprite-sheet-generator`, `stitch-screenshots` |
| [Merge PDF](../../../src/tools/merge-pdf/modes.ts) | `merge-pdf` | `interleave-pdf` |
| [Metronome](../../../src/tools/metronome/view.tsx) | `metronome` | `bpm-counter` |
| [Mock Data Generator](../../../src/tools/mock-data-generator/modes.ts) | `mock-data-generator` | `mock-json-generator`, `mock-csv-generator`, `random-name-generator` |
| [My Browser Information](../../../src/tools/browser-info/modes.ts) | `browser-info` | `user-agent-parser` |
| [Organize PDF Pages](../../../src/tools/organize-pdf/modes.ts) | `organize-pdf` | `rotate-pdf`, `reverse-pdf` |
| [Passphrase Generator](../../../src/tools/passphrase-generator/modes.ts) | `passphrase-generator` | – |
| [Password Protect PDF](../../../src/tools/protect-pdf/modes.ts) | `protect-pdf` | `unlock-pdf`, `change-pdf-password` |
| [PDF Inspector](../../../src/tools/pdf-inspector/modes.ts) | `pdf-inspector` | `edit-pdf-metadata`, `remove-pdf-metadata`, `pdf-page-counter`, `extract-pdf-attachments`, `flatten-pdf` |
| [PDF Pages per Sheet](../../../src/tools/pdf-page-layout/modes.ts) | `pdf-page-layout` | `pdf-booklet-maker`, `resize-pdf-pages`, `add-margins-to-pdf`, `crop-pdf` |
| [PDF to JPG Converter](../../../src/tools/pdf-to-jpg/modes.ts) | `pdf-to-jpg` | `pdf-to-png`, `pdf-to-webp`, `extract-images-from-pdf`, `pdf-to-long-image` |
| [PDF to Text Converter](../../../src/tools/pdf-to-text/modes.ts) | `pdf-to-text` | `pdf-to-markdown`, `pdf-word-counter`, `compare-pdf` |
| [PDF Viewer](../../../src/tools/pdf-viewer/view.tsx) | `pdf-viewer` | – |
| [Percentage Calculator](../../../src/tools/percentage-calculator/modes.ts) | `percentage-calculator` | `percentage-change-calculator`, `discount-calculator`, `tip-calculator`, `vat-calculator`, `unit-price-calculator` |
| [Photo Editor](../../../src/tools/photo-editor/modes.ts) | `photo-editor` | `grayscale-image`, `sepia-image`, `invert-image`, `black-and-white-image`, `duotone-image`, `colorize-image`, `change-image-hue`, `image-gamma-correction`, `posterize-image`, `solarize-image`, `blur-image`, `sharpen-image`, `pixelate-image`, `halftone-image`, `emboss-image`, `image-edge-detection`, `photo-to-sketch`, `add-vignette-to-image`, `add-film-grain` |
| [Placeholder Image Generator](../../../src/tools/placeholder-image-generator/modes.ts) | `placeholder-image-generator` | `text-favicon-generator`, `code-to-image`, `og-image-maker` |
| [Profit Margin Calculator](../../../src/tools/profit-margin-calculator/modes.ts) | `profit-margin-calculator` | `markup-calculator`, `break-even-calculator`, `roi-calculator`, `roas-calculator`, `cpm-calculator`, `cpc-calculator`, `ctr-calculator`, `conversion-rate-calculator`, `commission-calculator`, `salary-calculator`, `freelance-rate-calculator`, `billable-hours-calculator`, `revenue-calculator` |
| [QR Code Scanner](../../../src/tools/qr-code-scanner/modes.ts) | `qr-code-scanner` | – |
| [Random String Generator](../../../src/tools/random-string-generator/modes.ts) | `random-string-generator` | `nanoid-generator`, `random-hex-generator`, `random-base64-generator`, `secret-key-generator`, `pin-generator`, `random-number-generator`, `random-picker`, `dice-roller`, `coin-flip`, `random-color-generator` |
| [Redact Image](../../../src/tools/redact-image/modes.ts) | `redact-image` | `blur-part-of-image`, `pixelate-part-of-image` |
| [Regex Match Extractor](../../../src/tools/regex-extractor/modes.ts) | `regex-extractor` | `regex-splitter`, `regex-library` |
| [Remove White Background](../../../src/tools/remove-white-background/modes.ts) | `remove-white-background` | `green-screen-remover`, `signature-extractor` |
| [Screen Recorder](../../../src/tools/screen-recorder/view.tsx) | `screen-recorder` | `webcam-recorder`, `voice-recorder`, `webcam-photo` |
| [SemVer Calculator](../../../src/tools/semver-calculator/modes.ts) | `semver-calculator` | – |
| [Sign PDF](../../../src/tools/sign-pdf/modes.ts) | `sign-pdf` | `add-text-to-pdf`, `add-image-to-pdf`, `highlight-pdf`, `redact-pdf` |
| [Social Media Character Counter](../../../src/tools/social-character-counter/modes.ts) | `social-character-counter` | `thread-splitter`, `line-break-formatter`, `hashtag-formatter` |
| [Split PDF](../../../src/tools/split-pdf/modes.ts) | `split-pdf` | `extract-pdf-pages`, `delete-pdf-pages`, `delete-blank-pdf-pages` |
| [SQL IN Clause Generator](../../../src/tools/sql-in-clause-generator/modes.ts) | `sql-in-clause-generator` | `sql-minifier` |
| [Statistics Calculator](../../../src/tools/statistics-calculator/modes.ts) | `statistics-calculator` | `weighted-average-calculator`, `fraction-calculator`, `ratio-calculator`, `gcd-lcm-calculator`, `prime-number-checker`, `factorial-calculator`, `exponent-calculator`, `logarithm-calculator`, `modulo-calculator`, `quadratic-equation-solver`, `roman-numeral-converter`, `number-to-words`, `amount-in-words`, `percentile-calculator`, `scientific-calculator` |
| [Stopwatch](../../../src/tools/stopwatch/view.tsx) | `stopwatch` | `countdown-timer`, `pomodoro-timer` |
| [Subnet Calculator](../../../src/tools/subnet-calculator/modes.ts) | `subnet-calculator` | `subnet-splitter`, `ip-range-to-cidr`, `ip-address-converter`, `ipv6-calculator` |
| [SVG Optimizer](../../../src/tools/svg-optimizer/modes.ts) | `svg-optimizer` | `svg-to-png`, `svg-inspector`, `svg-to-data-uri`, `svg-to-jsx` |
| [Text Cleaner](../../../src/tools/text-cleaner/modes.ts) | `text-cleaner` | `sort-lines`, `remove-duplicate-lines`, `remove-empty-lines`, `remove-extra-spaces`, `trim-whitespace`, `reverse-lines`, `shuffle-lines`, `line-numbers`, `smart-quotes-to-straight`, `strip-html-tags` |
| [Text Encoder / Decoder](../../../src/tools/text-encoder/modes.ts) | `text-encoder` | `text-to-hex`, `hex-to-text`, `text-to-binary`, `binary-to-text`, `text-to-octal`, `octal-to-text`, `text-to-ascii`, `ascii-to-text`, `text-to-unicode`, `unicode-to-text`, `base32-encoder`, `base32-decoder`, `unicode-escape`, `unicode-unescape`, `json-escape`, `json-unescape`, `regex-escape`, `rot13`, `morse-code-translator`, `morse-code-decoder` |
| [Text Extractor](../../../src/tools/text-extractor/modes.ts) | `text-extractor` | `extract-emails`, `extract-urls`, `extract-phone-numbers`, `extract-numbers`, `extract-hashtags`, `extract-mentions` |
| [Text Redactor](../../../src/tools/text-redactor/modes.ts) | `text-redactor` | – |
| [Text to PDF Converter](../../../src/tools/text-to-pdf/view.tsx) | `text-to-pdf` | `markdown-to-pdf`, `html-to-pdf`, `docx-to-pdf` |
| [Time Zone Converter](../../../src/tools/time-zone-converter/modes.ts) | `time-zone-converter` | `world-clock`, `iso-8601-formatter`, `relative-time-calculator` |
| [Tone Generator](../../../src/tools/tone-generator/modes.ts) | `tone-generator` | `frequency-sweep-generator`, `noise-generator`, `binaural-beats-generator`, `dtmf-tone-generator` |
| [TOTP Code Generator](../../../src/tools/totp-generator/modes.ts) | `totp-generator` | – |
| [Type Scale Generator](../../../src/tools/type-scale-generator/modes.ts) | `type-scale-generator` | `clamp-generator`, `spacing-scale-generator`, `grid-calculator`, `golden-ratio-calculator`, `font-pairing` |
| [Unicode Character Inspector](../../../src/tools/unicode-inspector/modes.ts) | `unicode-inspector` | `whitespace-visualizer` |
| [Unit Converter](../../../src/tools/unit-converter/modes.ts) | `unit-converter` | `length-converter`, `weight-converter`, `area-converter`, `volume-converter`, `speed-converter`, `data-size-converter`, `time-converter`, `pressure-converter`, `energy-converter`, `power-converter`, `angle-converter` |
| [URL Parser](../../../src/tools/url-parser/modes.ts) | `url-parser` | `query-string-parser`, `query-string-builder`, `url-cleaner`, `utm-builder` |
| [Video Converter](../../../src/tools/video-converter/modes.ts) | `video-converter` | `mp4-to-webm`, `webm-to-mp4`, `mov-to-mp4`, `mkv-to-mp4`, `compress-video`, `resize-video` |
| [Video Inspector](../../../src/tools/video-inspector/modes.ts) | `video-inspector` | – |
| [Video to Images](../../../src/tools/video-to-images/modes.ts) | `video-to-images` | `video-thumbnail-generator`, `video-to-gif` |
| [Video Trimmer](../../../src/tools/video-trimmer/modes.ts) | `video-trimmer` | `crop-video`, `rotate-video`, `mute-video`, `video-speed-changer` |
| [Volume Changer](../../../src/tools/volume-changer/modes.ts) | `volume-changer` | `normalize-audio`, `audio-speed-changer`, `audio-pitch-changer`, `stereo-to-mono`, `swap-audio-channels` |
| [Watermark Images](../../../src/tools/image-watermark/modes.ts) | `image-watermark` | `add-logo-to-image`, `add-text-to-image`, `add-caption-to-image`, `meme-generator` |
| [Wi-Fi QR Code Generator](../../../src/tools/wifi-qr-code-generator/modes.ts) | `wifi-qr-code-generator` | `vcard-qr-code-generator`, `email-qr-code-generator`, `sms-qr-code-generator`, `event-qr-code-generator`, `location-qr-code-generator` |
| [Word Counter](../../../src/tools/word-counter/modes.ts) | `word-counter` | `character-counter`, `line-counter`, `sentence-counter`, `paragraph-counter`, `reading-time-calculator`, `duplicate-word-finder`, `repeated-phrase-finder` |
| [Word to HTML Converter](../../../src/tools/docx-converter/modes.ts) | `docx-converter` | `docx-to-markdown`, `docx-to-text` |
| [ZIP File Creator](../../../src/tools/zip-files/modes.ts) | `zip-files` | `unzip-files`, `batch-rename-files` |

## Quy tắc chung

- Ô bắt buộc còn trống thì chưa có kết quả và không báo lỗi. Số ngoài khoảng `min`–`max` báo tên ô và giới hạn.
- Máy tính: ô nhập bên trái, kết quả chính lớn bên phải, các số phụ bên dưới, bảng theo năm nếu có. Công cụ văn bản dùng `.editors`.
- Công cụ tạo ngẫu nhiên (`generate`) có kết quả ngay khi mở và dùng `crypto.getRandomValues`, loại bỏ lệch modulo.
- Văn bản tối đa 500.000 ký tự; bảng hiện 500 dòng đầu, nút sao chép lấy đủ.
- Mọi phép tính chạy trên trình duyệt. URL chỉ chứa ID trang, không chứa dữ liệu nhập.

- `run` có thể bất đồng bộ (mã hóa, tạo khóa, regex trong worker). Kết quả cũ ở lại đến khi có kết quả mới.
- `tick` chạy lại mỗi giây (đồng hồ, TOTP) và không tự lưu lịch sử. `live` là công cụ tạo cập nhật ngay, không có nút Generate.
- Ảnh SVG hiện qua thẻ `<img>`, CSS mẫu gán qua CSSOM, nên Content-Security-Policy vẫn cấm script và style nội tuyến.
- `stopwatch`, `keyboard-tester` và `html-playground` có giao diện riêng, không dùng `modes.ts`.

## An toàn

- **Encrypt Text:** AES-256-GCM, khóa từ PBKDF2-HMAC-SHA-256 600.000 vòng, muối 16 byte, IV 12 byte. Dữ liệu là Base64 của `TT1`, muối, IV, bản mã. Không được đổi định dạng `TT1` vì sẽ không mở được tin cũ.
- **Khóa:** tạo bằng WebCrypto. Khóa SSH Ed25519 theo định dạng OpenSSH, chưa có mật khẩu.
- **Passphrase:** danh sách 2.048 từ của BIP-39, 11 bit mỗi từ.
- **Text Redactor:** tìm theo mẫu, không tự nhận ra tên riêng; giao diện nhắc người dùng đọc lại.
- **Markdown Preview:** HTML thô hiện thành chữ, chỉ giữ liên kết `http(s)`, `mailto` và `#`, ảnh thành liên kết.
- **HTML Playground:** iframe `sandbox` không cho script; bỏ `script`, `link`, `iframe`; không tải ảnh ngoài.
- **Regex Extractor, Splitter:** chạy trong worker, dừng sau 2 giây.

## Thiết kế và giấy tờ

- **Màu:** bảng màu và thang màu xoay, đổi sáng trong OKLCH, giảm chroma khi ra ngoài sRGB. Mù màu theo ma trận Machado và cộng sự (2009).
- **SVG Optimizer:** bỏ dữ liệu của trình soạn thảo, id không dùng và số lẻ thừa. Không gộp hay đổi hình.
- **Mã vạch:** đã quét lại bằng ZXing cho Code 128, Code 39, ITF, EAN-13, EAN-8. UPC-A là EAN-13 có số 0 đứng đầu.
- **Hóa đơn:** tính bằng số nguyên theo đơn vị nhỏ nhất của tiền tệ, làm tròn nửa lên ở từng dòng. Giảm giá trước, thuế sau, phí vận chuyển không chịu thuế. PDF do cửa sổ in của trình duyệt tạo nên giữ đủ dấu tiếng Việt.
- `invoice-generator` có giao diện riêng, không dùng `modes.ts`.

## Ảnh và tệp

Công cụ nhận tệp dùng khung chung [`src/shared/file-tool`](../../../src/shared/file-tool/types.ts): mỗi chế độ khai báo loại tệp, số tệp, thiết lập, vùng chọn và hàm `run`. Tệp chỉ được đọc trong trình duyệt. Lịch sử chỉ lưu tên tệp và thiết lập, không lưu nội dung hay mật khẩu.

- **Giải mã ảnh:** qua `<img>` nên hướng chụp EXIF được áp dụng và SVG dùng được. Giới hạn 16.384 px mỗi cạnh, 100 megapixel. HEIC chỉ mở được trong Safari.
- **Lưu ảnh:** PNG, JPG, WebP do trình duyệt ghi; công cụ báo lỗi nếu trình duyệt không hỗ trợ thay vì lặng lẽ trả PNG. BMP, ICO và PNG bảng màu do Torin Tools ghi. Ảnh lưu lại không có siêu dữ liệu.
- **Bộ lọc:** chạy trong worker, là hàm thuần trên mảng RGBA nên có unit test.
- **Nén:** giữ bản gốc khi bản nén không nhỏ hơn. Nén theo dung lượng giảm chất lượng xuống tối thiểu 30 rồi mới thu nhỏ ảnh.
- **Xóa EXIF:** bỏ đoạn dữ liệu, không nén lại; giữ hồ sơ màu và hướng ảnh.
- **Che ảnh:** tô đè điểm ảnh. Làm mờ và vỡ ô có thể bị khôi phục, giao diện có nhắc.
- **Xóa nền:** theo màu, không nhận diện chủ thể. Xóa nền bằng AI cần tải mô hình nên chưa làm.
- **Giải nén:** kiểm tra dung lượng khai báo trước khi giải nén (tối đa 1 GB), không hỗ trợ ZIP có mật khẩu.
- **Mã hóa tệp:** cùng định dạng AES-256-GCM với Encrypt Text; tên tệp nằm trong phần đã mã hóa.

## Công cụ PDF và Word

Dùng khung công cụ tệp ở trên. `@cantoo/pdf-lib` sửa và ghi PDF, `pdfjs-dist` đọc chữ và vẽ trang, `mammoth` đọc DOCX. Mã chung nằm ở [`src/shared/pdf`](../../../src/shared/pdf/document.ts). Các tệp lớn này chỉ tải khi cần và được giữ lại để dùng ngoại tuyến sau lần đầu.

- **Khoảng trang:** `1-3, 5, 8-`, `odd`, `even`, `last`; `2r90` xoay trang. Trang không tồn tại thì báo lỗi, không bỏ qua.
- **Che thông tin:** mọi trang được vẽ lại thành ảnh nên chữ, liên kết và siêu dữ liệu cũ không còn trong tệp. Có test đọc lại tệp đã che.
- **Mật khẩu:** AES-256. Mở khóa cần đúng mật khẩu, công cụ không dò mật khẩu. Mật khẩu không được lưu vào lịch sử. Các công cụ khác từ chối tệp đang khóa và chỉ sang Unlock PDF.
- **Nén:** chỉ lưu lại ảnh 8 bit RGB, xám và JPEG; ảnh CMYK, JBIG2, JPEG 2000 giữ nguyên. Giữ bản gốc nếu không nhỏ hơn.
- **Chữ đóng lên trang:** Helvetica có sẵn cho chữ Latin. Chữ ngoài bộ này, gồm tiếng Việt, được vẽ thành ảnh nên không chọn được.
- **Ký PDF:** chèn hình chữ ký, không phải chữ ký số có chứng thư; giao diện có nói rõ.
- **Văn bản, Markdown, HTML, Word sang PDF:** dùng cửa sổ in của trình duyệt để giữ chữ thật. HTML và DOCX đi qua danh sách thẻ cho phép; không chạy mã, không tải ảnh từ bên ngoài. DOCX giữ chữ, bảng và ảnh, không giữ bố cục trang.
- **PDF sang chữ:** không nhận dạng chữ trong ảnh quét.

## Công cụ âm thanh và video

Mã chung nằm ở [`src/shared/media`](../../../src/shared/media/sound.ts). `mediabunny` đọc và ghi tệp, dùng bộ giải mã và mã hóa có sẵn của trình duyệt (WebCodecs); `@breezystack/lamejs` ghi MP3 vì trình duyệt không có bộ mã hóa này. Không dùng WebAssembly do Content-Security-Policy chặn.

- **Trình duyệt quyết định định dạng:** M4A cần trình duyệt ghi được AAC, H.265 cần máy đọc được. Khi không được, công cụ báo rõ và gợi ý định dạng khác. Nếu mất tiếng thì ghi ngay cạnh tệp kết quả.
- **MP4 và MOV:** chỉ giữ nguyên hình H.264, H.265. VP9 và Opus nằm được trong MP4 nhưng nhiều trình phát không mở, nên được chuyển sang H.264 và AAC khi có thể.
- **Xử lý âm thanh:** hàm thuần trên mảng số, có unit test. Đổi tốc độ giữ cao độ dùng WSOLA. Cân âm lượng theo mức RMS trung bình, không phải LUFS.
- **Nén theo dung lượng:** tính bitrate từ thời lượng, chừa 6% cho phần khung tệp; giữ bản gốc nếu không nhỏ hơn.
- **Giới hạn:** âm thanh tối đa 3 giờ. Video được ghi trong bộ nhớ nên tệp rất lớn có thể vượt bộ nhớ máy.
- **Ghi màn hình, camera, micrô:** chỉ xin quyền sau khi bấm nút; dừng thiết bị khi dừng ghi hoặc rời trang. Bản ghi không vào lịch sử.

## Phông chữ và thư mục

- **Đọc phông chữ:** [`font.ts`](../../../src/tools/font-inspector/font.ts) đọc trực tiếp các bảng OpenType. WOFF giải nén bằng `DecompressionStream`, WOFF2 bằng gói `brotli` (MIT), chỉ tải khi mở tệp WOFF2.
- **Ghép phông:** chỉ dùng phông có sẵn trên thiết bị, không gọi Google Fonts.
- **Thư mục:** chế độ có `folder: true` cho chọn hoặc thả cả thư mục. Trang chỉ đọc tên, dung lượng, ngày sửa. Lịch sử lưu tên thư mục gốc và cây kết quả.

## Chưa làm

- AI Background Remover: phải tải mô hình từ bên ngoài.
- PPTX sang PDF: chưa có cách dựng lại slide đúng bố cục ngay trong trình duyệt.
- HTTP Client: phải gửi dữ liệu người dùng tới máy chủ họ nhập, trái quy tắc chỉ xử lý trên máy.
- JavaScript Playground: Content-Security-Policy của trang chặn mã người dùng nhập.
- Audio Transcription: phải tải mô hình nhận dạng giọng nói từ bên ngoài.

## Quy ước tính

- **Khoản vay, lãi kép:** kỳ hạn tháng, lãi suất năm chia 12. Không gồm phí, thuế thu nhập hay lãi thả nổi.
- **Ngày:** ngày lịch Gregorian, không theo múi giờ. Cộng tháng vào ngày cuối tháng thì lùi về ngày cuối tháng đích (31/01 + 1 tháng = 28 hoặc 29/02); người sinh 29/02 tròn tuổi ngày 28/02 ở năm không nhuận.
- **Thống kê:** tứ phân vị nội suy tuyến tính (như `QUARTILE.INC`); hiện cả độ lệch chuẩn mẫu và tổng thể.
- **Subnet:** /31 có 2 địa chỉ dùng được, /32 có 1.
- **JSON sang SQL, CSV sang SQL:** nháy đơn được nhân đôi, tên cột được bọc theo hệ quản trị. Kết quả dùng để nạp dữ liệu, không thay cho truy vấn có tham số.
- **BMI, calo:** chỉ cho người lớn, là ước tính, không phải chẩn đoán.
- **ROT13, Base32, Morse:** là mã hóa ký tự, không bảo mật.

[Kiểm thử logic](../../../tests/quick-tools.test.ts) · [Kiểm thử trình duyệt](../../../tests/browser/quick-tools.spec.ts) · [Kiểm thử công cụ tệp](../../../tests/file-tools.test.ts) · [Kiểm thử PDF](../../../tests/pdf-tools.test.ts) · [Kiểm thử âm thanh và video](../../../tests/media-tools.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-22-initial.md) · [Bản lưu đợt 2](archive/2026-12-22-round-2.md) · [Bản lưu đợt 3](archive/2026-12-22-round-3.md).
