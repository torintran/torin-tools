# Chuẩn giao diện công cụ Torin Tools

Áp dụng cho mọi công cụ trong `src/tools/<id>/`, gồm cả công cụ mới. Mục tiêu: người dùng gặp cùng một bố cục, cùng tên nút và cùng cách báo lỗi ở mọi công cụ.

## Bố cục

Từ trên xuống: ghi chú kỹ thuật gập (`ToolNote`) → chế độ (Encode/Decode…) → tùy chọn → Input/Output → phản hồi (lỗi, cảnh báo) → thanh hành động (`ToolActions`).

Input và Output đặt cạnh nhau trong `div.editors` (một cột dưới 570px). `.editors` dùng CSS subgrid để label, mô tả, ô nhập và lỗi của hai cột luôn cùng hàng: mô tả hay lỗi dưới một label không đẩy ô đó thấp hơn ô bên cạnh. Một cột có thể là `div` bọc một ô nhập cùng nội dung phụ (ví dụ `.output-column` của JSON Formatter): nội dung phụ tự xuống dưới ô. `tests/browser/ux.spec.ts` kiểm tra đỉnh các ô thẳng hàng ở mọi công cụ dùng `.editors`; công cụ mới dùng `.editors` thì thêm vào danh sách đó.

Ghi chú kỹ thuật dài luôn nằm trong `ToolNote` để ô nhập nằm trong màn hình đầu trên điện thoại (iPhone 13, 390×664).

## Trang chủ, trang nhóm và công cụ liên quan

- Nhóm khai báo ở `src/app/categories.ts`: thứ tự, URL (`/text-tools/`), tên, mô tả, biểu tượng. `groupKey` của công cụ phải thuộc một nhóm.
- Trang chủ: tiêu đề và ô tìm kiếm lớn, công cụ dùng nhiều, thẻ nhóm kèm số lượng, rồi từng nhóm. Trang nhóm liệt kê cả trang con.
- Thẻ công cụ là một hàng gọn: biểu tượng, tên, mô tả tối đa hai dòng (một dòng trên điện thoại).
- Cuối trang công cụ có tối đa sáu công cụ liên quan: trang con cùng công cụ trước, rồi công cụ cùng nhóm.

## Máy tính

- Ô nhập bên trái, kết quả bên phải; trên điện thoại kết quả nằm dưới ô nhập.
- Kết quả đầu tiên là số chính, hiện lớn và có nút sao chép; các số còn lại là ô nhỏ. Bảng chi tiết nằm dưới thanh hành động.

## Thanh hành động

Dùng `ToolActions` từ `src/shared/tool-actions.tsx`:

```text
[Nút chính] [Copy output] [nút phụ…] trạng thái clipboard ………… [Clear]
```

- Nút chính: filled, động từ + đối tượng ("Format JSON", "Generate UUIDs", "Compare texts"). Mặc định là nút submit của form.
- Copy: "Copy output" / "Sao chép kết quả", vô hiệu khi chưa có kết quả. Giá trị từng dòng dùng nút icon có `aria-label` "Copy {label}".
- Clear: subtle, luôn ở cuối hàng, xóa cả input lẫn kết quả. Không đặt Clear ở hàng tùy chọn.

## Hàng tùy chọn

- Tùy chọn nằm trong `div.tool-options` (lưới auto-fit, ô tối thiểu 166 px). Một ô đứng một mình trong hàng giữ độ rộng tối đa 320 px, không kéo hết panel.
- Converter có chiều chuyển đổi dùng `DirectionPicker` (`src/shared/direction-picker.tsx`): From · nút đảo · To. Nút đảo có cột cố định 44 px, luôn ngang hàng với hai ô; khi panel hẹp hơn 420 px hàng tự xếp dọc From → ⇅ → To (container query, không phụ thuộc kích thước màn hình). Không tự dựng hàng From/To bằng `div` riêng.

## Chọn tệp

Mọi ô chọn tệp dùng `FileDropzone` (`src/shared/file-dropzone.tsx`): khung rộng bằng hàng tùy chọn, cao tối thiểu 150 px, bấm bất kỳ đâu (hoặc Enter/Space) để mở hộp chọn tệp, nhận một tệp kéo thả. Dòng `hint` ghi giới hạn kích thước và "Files are processed locally in your browser". Sau khi chọn, khung đổi thành thẻ tên tệp · dung lượng · Change · Remove.

## Tự động chuyển đổi

- Một tên duy nhất: **Auto-convert** / **Tự động chuyển đổi** (`AutoConvertToggle`).
- Mặc định bật với công cụ văn bản nhẹ (JSON, Base64 văn bản, URL, Whitespace). Công cụ luôn tự chạy (Date-time, Temperature, MAC) không có công tắc.
- Khi bật, `ToolActions auto` thay nút chính bằng nhãn "Converting automatically as you type". Không để nút chính xám mà không giải thích.
- Dùng `useAutoConvert` thay vì tự viết lại logic auto/manual.

## Trạng thái ban đầu

Công cụ **tạo** giá trị hiển thị kết quả ngay khi mở. Công cụ **xử lý dữ liệu của người dùng** mở ra với ô nhập trống để người dùng dán ngay, không phải xóa ví dụ trước.

| Loại | Cách làm |
| --- | --- |
| Công cụ tạo giá trị (UUID, Password) | Tạo sẵn kết quả ở lần render đầu bằng lazy initializer `useState(() => …)`, không dùng `useEffect`, để không nhấp nháy ô trống. Nút tạo lại vẫn giữ nguyên. |
| Công cụ nhận dữ liệu (JSON, Base64, URL, Regex, QR, Color, Temperature…) | Ô nhập trống, `placeholder` gợi ý định dạng. `useToolInput(example)` (`src/shared/use-tool-input.ts`) + nút `ExampleButton` ("Load example" / "Dùng ví dụ", `src/shared/example-button.tsx`) đặt trong `ToolActions`. Khi ví dụ đang hiện, focus chọn toàn bộ và dán thay toàn bộ. Ví dụ có thể đổi theo chế độ hoặc ngôn ngữ cho tới khi người dùng sửa. |
| Ví dụ dài (chứng chỉ, JWT, CSR) | `ExampleButton` tải hoặc tạo ví dụ bằng `import()` để không tăng bundle. |
| Date-Time Converter | Giữ thời điểm hiện tại: đó là giá trị sống, không phải dữ liệu mẫu. |
| Tệp, khóa, mật khẩu, API key | Để trống, không có ví dụ. |

- Không dùng dòng mô tả kiểu "Example input…" dưới label: nó làm lệch cột Input/Output.
- Không tạo giá trị ngẫu nhiên hay thời gian ở cấp module hoặc trong `tool.ts`: `scripts/prerender.ts` import mọi `tool.ts` khi build.
- Ví dụ dùng dữ liệu giả lập (`example.com`, tên mẫu), không chứa secret thật.

## Trạng thái

| Trạng thái | Cách hiển thị |
| --- | --- |
| Trống | Không viền đỏ, không cảnh báo, Copy vô hiệu. Bấm nút chính khi trống chỉ hiện gợi ý trung tính (`p.hint`). |
| Lỗi | `useFieldError` cho ô nhập (viền đỏ, `aria-invalid`, `aria-describedby`) + `ToolError`: câu lỗi dễ hiểu, cách sửa, và nút sửa nhanh khi có (`fix`). Khi tự động chuyển đổi, dùng `live` để thông báo lịch sự. |
| Cảnh báo | `ToolWarning`, đặt ngay dưới Output (trong cột Output khi Input/Output nằm cạnh nhau), chỉ khi đã có kết quả (số mất chính xác, chữ ký chưa xác minh). |
| Thành công | Kết quả + Copy hoạt động; không thêm banner thừa. |

Thông báo lỗi lấy từ catalog dịch. Logic thuần ném lỗi có mã (ví dụ `DateTimeError`, `JwtError`) để view chọn đúng câu EN/VI.

## Tên và ngôn từ

- Tên công cụ EN dùng Title Case, ưu tiên từ khóa người dùng tìm trên Google ("JSON Formatter", "UUID Generator", "URL Encode / Decode").
- Tên VI dịch động từ, giữ thuật ngữ kỹ thuật phổ biến: JSON, JWT, URL, Base64, UUID, CSR, PEM ("Định dạng JSON", "Giải mã JWT", "Tạo UUID").
- Mô tả bắt đầu bằng động từ, nêu định dạng chính để người dùng tìm thấy.

## Quyền riêng tư

- Không gửi input, output, khóa, token hay tên tệp lên server, log hoặc analytics. Không ghi chúng vào URL.
- localStorage chỉ chứa `torin.locale.v1`, `torin.tools.v1` (ID công cụ gần đây, ghim) và `torin.history.v1` (cài đặt lịch sử). Xem [quyền riêng tư](privacy.md).
- Lịch sử là opt-in và chỉ nằm trong IndexedDB của trình duyệt. Công cụ ghi lịch sử bằng `useToolHistory` (`src/app/history/react.ts`): `commit` cho hành động rõ ràng (nút chính, Copy qua `ToolActions onCopy`), `commitIdle` khi Auto-convert và người dùng ngừng gõ 2 giây, `restore` để nạp lại mục người dùng chọn. Không ghi dữ liệu mẫu (`useToolInput().isExample`) hay kết quả tự tạo khi mở trang, trừ khi người dùng sao chép. Khi lịch sử bật, câu ghi chú quyền riêng tư trên trang công cụ chuyển sang "Nothing is uploaded… history stays in this browser".
- Tùy chọn có thể chia sẻ qua URL bằng `useToolOptions` (`src/app/url-options.ts`) với danh sách khóa và giá trị cho phép, ví dụ `/uuid/#version=v4&count=10`. Tùy chọn luôn nằm sau `#` để không bao giờ tới server.

## Accessibility và mobile

- Vùng chạm tối thiểu 40 px, 44 px với `pointer: coarse`.
- Chữ và placeholder đạt tương phản tối thiểu 4.5:1.
- Phần tử mở/đóng là `<button aria-expanded aria-controls>`, không đặt `aria-expanded` lên liên kết.
- `tests/browser/a11y.spec.ts` chạy axe-core (WCAG 2 A/AA) trên trang chủ và mọi công cụ; công cụ mới tự được kiểm vì danh sách lấy từ catalog.
