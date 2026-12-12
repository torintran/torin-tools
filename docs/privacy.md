# Quyền riêng tư và luồng dữ liệu

| Dữ liệu | Xử lý | Lưu trữ |
| --- | --- | --- |
| Base64, tệp, JWT, khóa và kết quả | Xử lý cục bộ trong bộ nhớ của trình duyệt hoặc WebView. File Base64 chạy trong Web Worker. Ký và xác minh JWT dùng Web Crypto với khóa người dùng nhập. | Không bao giờ gửi lên server. Khi lịch sử tắt (mặc định), dữ liệu mất khi reload hay đóng trang. Khi người dùng bật lịch sử, xem dòng "Lịch sử" bên dưới. Copy ghi vào clipboard hệ điều hành và Download tạo file khi người dùng chọn. |
| Tệp P12/PFX, mật khẩu và PEM | Web Worker đọc tệp và xác minh MAC cục bộ. Khóa riêng chỉ hiện sau khi người dùng chọn. | Torin không tải lên máy chủ hay lưu hồ sơ. PEM chỉ ra clipboard hoặc thành tệp khi người dùng bấm sao chép hoặc tải. |
| Ngôn ngữ giao diện | Người dùng chọn EN hoặc VI trên thanh công cụ. Lần đầu theo `navigator.language` mà không ghi storage. | Chỉ khi người dùng đổi ngôn ngữ, Torin ghi `torin.locale.v1` vào localStorage. |
| Lịch sử (opt-in) | Lần đầu vào web, hộp thoại hỏi có bật lịch sử không (Enable history / Not now). Chưa trả lời hoặc chọn Not now thì không lưu gì. Khi bật, các công cụ lưu input, kết quả, tùy chọn và các trường cần để khôi phục, kể cả mật khẩu, token, private key và khóa người dùng nhập. Kết quả tự tạo khi mở trang và dữ liệu mẫu không được lưu, trừ khi người dùng sao chép. Nội dung file (P12, chứng chỉ, file băm, file Base64) và ZIP không được lưu, chỉ giữ tên file và kết quả. | Chỉ trong trình duyệt này: IndexedDB `torin` › `history`, chưa mã hóa. Tối đa 100 mục mới nhất và 2 MB; trường nào quá 32 KB thì bỏ hẳn. Cài đặt ở localStorage `torin.history.v1`. Ai dùng chung trình duyệt cũng xem được. Drawer Lịch sử & dữ liệu cho tắt lịch sử (có hỏi xóa mục đã lưu), xóa từng mục, xóa theo công cụ, hoặc xóa toàn bộ dữ liệu cục bộ (lịch sử, công cụ gần đây/đã ghim, cài đặt lịch sử, tùy chọn xóa cả file offline). Không có gì trong số này được gửi lên server. |
| Công cụ gần đây và đã ghim | Torin ghi ID công cụ (ví dụ `json-formatter`) khi người dùng mở hoặc ghim một công cụ. | localStorage `torin.tools.v1` chỉ giữ tối đa 6 ID gần đây và 12 ID đã ghim. Không có dữ liệu nhập hay kết quả. Nút Clear trên trang All tools xóa danh sách gần đây. |
| Tùy chọn trên URL | Một số công cụ ghi cài đặt khác mặc định vào fragment của URL, ví dụ `/json-formatter/#indent=4` hoặc `/uuid/#version=v4&count=10` (bản desktop: `#uuid?version=v4&count=10`). Trình duyệt không gửi fragment lên server. | Chỉ các khóa và giá trị trong danh sách cho phép, tối đa 64 ký tự. Không bao giờ ghi dữ liệu nhập, token, khóa hay kết quả vào URL. |
| API key và workspace Postman | Direct gửi thẳng tới Postman qua HTTPS. Relay tự host đọc key và workspace trong RAM để chuyển tiếp khi người dùng chọn gateway. | Torin không lưu các trường này vào cơ sở dữ liệu, cookie hay cache phía server. Khi người dùng bật lịch sử, workspace và API key được giữ trong lịch sử của trình duyệt để dùng lại (xem dòng "Lịch sử"); file ZIP thì không. Gateway không ghi request, response hoặc header vào log. |
| JSON và ZIP backup | Dữ liệu trả về từ Postman đi qua kết nối đã chọn. Client tạo ZIP trong Worker. | ZIP chỉ thành file khi người dùng chọn Download hoặc Save. ZIP chưa mã hóa và có thể chứa thông tin bí mật. |
| Kiểm tra phiên bản | Một GET công khai tới `version.json`. Client so sánh phiên bản tại chỗ. | Không có lịch sử kiểm tra phiên bản trên Torin. |
| Tài nguyên app | Máy chủ phục vụ file tĩnh. | Service worker chỉ cache danh sách tài nguyên đã biết tại build. Tệp backup, yêu cầu gateway và manifest cập nhật nằm ngoài danh sách đó. |

Base64 là biểu diễn có thể đảo ngược. Giải mã JWT chỉ đọc header và payload. Nút Verify kiểm tra chữ ký bằng khóa đã nhập. Ứng dụng sử dụng token vẫn cần tự kiểm tra các claim. HTTPS bảo vệ dữ liệu khi truyền đến Postman hoặc gateway. Torin không mã hóa một ZIP mà người dùng đã tải xuống.

Torin không có tài khoản, analytics, database hay upload file. Lịch sử chỉ nằm trong trình duyệt của người dùng và chỉ khi họ bật. Khi gateway được bật, máy chủ vẫn phải nhìn thấy thông tin cần thiết để gửi request tới Postman. Khi bật gateway sau reverse proxy, tắt access log và caching cho `/api/postman/*` ở từng lớp.
Host hoặc CDN có thể thấy IP và các thông tin HTTP cơ bản nếu hạ tầng ghi nhận chúng. Để giữ cam kết triển khai, cấu hình HTTPS, tắt log thông tin request ở lớp host và dùng origin dành riêng cho Torin.

Server đi kèm gửi `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff` và Content Security Policy giới hạn script, stylesheet, worker, fetch và form. Nếu chỉ chép các file web lên nền tảng khác, thêm các header tương đương. Ví dụ CSP cho host tĩnh:

```text
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; worker-src 'self'; connect-src 'self' https://api.github.com https://api.postman.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
```

Torin quản lý cách app giữ dữ liệu. Clipboard, trình duyệt, hệ điều hành, Postman và hạ tầng triển khai có chính sách riêng.

[Tài liệu CORS của trình duyệt](https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/CORS) · [localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) · [CSP connect-src](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src).
