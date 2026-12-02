# Cron Expression Parser

ID `cron-expression-parser`. Giải thích biểu thức cron và tính các lần chạy tiếp theo ngay trên thiết bị. Nhóm: Chuyển đổi.

- **Cú pháp:** 5 trường (phút, giờ, ngày trong tháng, tháng, thứ) như [crontab(5)](https://man7.org/linux/man-pages/man5/crontab.5.html); 6 trường với giây đứng đầu; macro `@yearly`/`@annually`, `@monthly`, `@weekly`, `@daily`/`@midnight`, `@hourly`; tên tháng và thứ (`JAN`, `MON`); ký tự kiểu Quartz `L`, `W`, `#`, `?`. Thứ 0–7, 0 và 7 là Chủ nhật. 7 trường (có năm) bị từ chối vì crontab không có.
- **Lần chạy tiếp theo:** thư viện [croner](https://github.com/hexagon/croner) 11.0.1, chế độ `5-or-6-parts`. Chọn 5 hoặc 10 lần; múi giờ thiết bị, UTC hoặc IANA bất kỳ từ `Intl.supportedValuesOf('timeZone')`. Tìm tối đa 5 năm (`stopAt`), nên `0 0 30 2 *` báo "không chạy lần nào" thay vì treo.
- **Ngày trong tháng và thứ:** khi cả hai đều không phải `*`/`?`, mặc định OR như crontab/Vixie; có tùy chọn AND (croner `domAndDow`).
- **Mô tả bằng lời:** [cronstrue](https://github.com/bradymholt/cRonstrue) 3.54.0, giờ 24h, tiếng Anh hoặc tiếng Việt theo giao diện. Bản tiếng Việt sửa hai cụm sai của thư viện ("vào 30 ngày trong tháng" → "vào ngày 30 của tháng", "và hơn" → "hoặc vào").
- **Giờ mùa hè (DST):** khi múi giờ có đổi giờ và trường giờ không bắt đầu bằng `*`, hiện ghi chú. Theo croner: giờ cố định đơn lẻ rơi vào khoảng bị bỏ qua chạy ngay sau khi đổi giờ và chạy một lần trong giờ lặp; khoảng/bước nhảy bỏ qua giờ mất và chạy ở cả hai giờ lặp.
- **Lỗi:** `CronInputError` mã `empty`, `tooLong` (> 200 ký tự), `parts`, `reboot` (`@reboot` không có lịch), `step` (`/0`), `range` (`5-1`), `value` (ngoài khoảng), `invalid`.
- **Quyền riêng tư:** chỉ múi giờ, số lần chạy và chế độ OR/AND vào URL fragment; biểu thức không vào URL hay storage.
- **Ngoài phạm vi:** builder bằng giao diện, định dạng AWS EventBridge, Kubernetes `CronJob` có `TZ=`.

[Điểm vào](../../../src/tools/cron-expression-parser/tool.ts) · [Logic](../../../src/tools/cron-expression-parser/cron.ts) · [Kiểm thử](../../../tests/cron.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
