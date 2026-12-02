# SQL Formatter

ID `sql-formatter`. Định dạng câu SQL ngay trên thiết bị. Nhóm: Chuyển đổi.

- **Thư viện:** [sql-formatter](https://github.com/sql-formatter-org/sql-formatter) 15.10.0 qua `formatDialect`, chỉ đóng gói 8 dialect: Standard SQL, MySQL, MariaDB, PostgreSQL, SQL Server (T-SQL), SQLite, Oracle PL/SQL, BigQuery.
- **Tùy chọn:** thụt lề 2, 4 dấu cách hoặc Tab; từ khóa VIẾT HOA, viết thường hoặc giữ nguyên. Các câu lệnh cách nhau bằng `;` được tách bằng một dòng trống (`linesBetweenQueries: 1`).
- **Placeholder:** mọi dialect nhận `?`, `:name`, `@name`, `$1` (`paramTypes`), để câu lệnh từ driver và ORM định dạng được mà không phải sửa.
- **Giữ nguyên:** comment `--` và `/* */`, nội dung chuỗi và định danh có ngoặc. Công cụ chỉ đổi cách trình bày, không kiểm tra câu lệnh với cơ sở dữ liệu.
- **Lỗi:** `SqlFormatError` mã `empty`, `tooLarge` (> 1 MB), `syntax` kèm dòng và cột lấy từ thông báo của thư viện, gợi ý kiểm tra ngoặc, dấu nháy hoặc chọn đúng dialect.
- **Chạy nền:** trong Worker qua `runInWorker`, dừng sau 5 giây.
- **Quyền riêng tư:** chỉ dialect, thụt lề, kiểu từ khóa và chế độ tự động vào URL fragment; câu lệnh không vào URL hay storage.
- **Ngoài phạm vi:** minify SQL, tô màu cú pháp.

[Điểm vào](../../../src/tools/sql-formatter/tool.ts) · [Logic](../../../src/tools/sql-formatter/format.ts) · [Kiểm thử](../../../tests/sql.test.ts) · [Bản lưu nguồn đầu tiên](archive/2026-12-02-initial.md).
