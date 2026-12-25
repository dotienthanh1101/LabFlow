# LabFlow · Quản lý phòng thí nghiệm

Ứng dụng tiếng Việt chạy trên React + Vite, FastAPI, PostgreSQL. Mở [giao diện](http://127.0.0.1:8010) và [Swagger](http://127.0.0.1:8010/docs) sau khi bật máy chủ.

![Tổng quan](docs/screens/dashboard.png)

## Chạy demo trên Windows

1. Cần Python 3.10 trở lên, Node.js 22.12+ hoặc 24, PostgreSQL 18 kèm btree_gist. Máy đã thử dùng Python 3.10, Node 24, Edge và PostgreSQL 18.
2. Giải nén vào thư mục có quyền ghi. Nhấp đúp **start.cmd**. Lần đầu cần Internet để cài thư viện. Nếu dùng bản PostgreSQL ở vị trí khác, đặt biến PG_BIN thành đường dẫn thư mục bin trước khi chạy. Cổng 55438 và 8010 phải trống.
3. Đợi Uvicorn báo đã chạy rồi vào http://127.0.0.1:8010. Khi server đã bật, chỉ cần mở đường dẫn.
4. Dừng API bằng Ctrl+C. Để dừng PostgreSQL riêng từ thư mục dự án, chạy PowerShell bên dưới.

```powershell
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' stop -D .pgdata -m fast
```

| Vai trò | Email |
|---|---|
| Quản trị viên | admin@lab.edu.vn |
| Cán bộ | staff@lab.edu.vn |
| Giảng viên | teacher@lab.edu.vn |
| Sinh viên | student@lab.edu.vn |

Mật khẩu chung **LabDemo@2026** chỉ cho bản demo cục bộ. Dữ liệu mẫu được tạo khi chưa có người dùng. Bản đã chạy lưu dữ liệu qua các lần khởi động. Ngày mẫu tính theo lần khởi tạo đầu tiên. Không chia sẻ .pgpassword hoặc .pgdata và không đưa máy chủ demo lên Internet.

## Phát triển và kiểm thử

Từ thư mục gốc khi đã cài thư viện, chạy từng lệnh phù hợp.

```powershell
# Tạo môi trường, cài lại và chạy
powershell.exe -ExecutionPolicy Bypass -File .\setup.ps1
# Chạy API và giao diện đã build
powershell.exe -ExecutionPolicy Bypass -File .\run.ps1
# Phát triển giao diện trong terminal thứ hai
npm.cmd --prefix frontend run dev
# Sau khi sửa giao diện
npm.cmd --prefix frontend run build
# Kiểm thử API trên schema riêng
powershell.exe -ExecutionPolicy Bypass -File .\test.ps1
# Cần API demo đang chạy, có Edge và tài khoản mẫu gốc
node frontend/check.mjs
node frontend/report.mjs
```

check.mjs ghi lại ảnh và PDF mẫu từ cơ sở dữ liệu đang chạy. report.mjs dựng HTML, PDF báo cáo và SVG trang tổng quan. Chỉ chạy trên dữ liệu giả lập. Để sử dụng Postman, nhập docs/LabFlow.postman_collection.json, bật cookie và chạy lần lượt từ đầu trên demo mới. Bộ này tạo lịch và giao dịch thật trong demo. Nếu chạy lại ngay, đổi giờ hoặc phòng cho bước đặt lịch. Mở một cửa sổ riêng tư hay hồ sơ trình duyệt khác để đăng nhập đồng thời hai vai trò.

## Chạy với PostgreSQL có sẵn

Dùng cơ sở dữ liệu trống dành riêng cho LabFlow, cho phép tạo bảng và btree_gist. Cài requirements.txt vào môi trường ảo, chạy npm ci và npm run build trong frontend. Từ thư mục gốc đặt DATABASE_URL dạng postgresql://user:password@localhost:5432/labflow. Đặt LAB_DEMO=1 nếu cần dữ liệu mẫu, hoặc LAB_DEMO=0 và ADMIN_PASSWORD tối thiểu 10 ký tự để chỉ tạo admin@lab.edu.vn. Chạy python -m uvicorn backend.main:app --port 8010. Không dùng run.ps1 cho chế độ này vì nó tự cấu hình cụm demo. Cờ HTTPS=1 dành cho cookie khi triển khai sau HTTPS. Cần bổ sung kiểm soát vận hành trước khi triển khai thực tế.

## Hồ sơ môn học

- [Báo cáo PDF](docs/Bao-cao.pdf) và [bản nguồn](docs/Bao-cao.md) gồm khảo sát giả định, SRS, thiết kế, kiểm thử và kịch bản demo.
- [Sáu sơ đồ Draw.io](docs/LabFlow.drawio) có thể chỉnh sửa, kèm từng bản SVG. [DDL](backend/schema.sql) mô tả các khóa và ràng buộc.
- [Thiết kế SVG](docs/Figma-Dashboard.svg) để kéo vào Figma. Đây là bản dựng vector gần đúng. Đối chiếu [ảnh giao diện thực](docs/screens) khi chỉnh sửa.
- [Postman](docs/LabFlow.postman_collection.json), [Pytest](tests/test_api.py), [Playwright](frontend/check.mjs) và [báo cáo sử dụng mẫu](docs/bao-cao-mau.pdf).
- Workflow GitHub Actions trong .github/workflows/check.yml chạy Pytest và build khi push hoặc mở pull request. Chưa liên kết kho từ xa.

PDF báo cáo thống kê được tạo bằng nút **In / PDF** rồi chọn **Lưu dưới dạng PDF** trong trình duyệt. QR hoạt động qua localhost hoặc HTTPS. Nhập mã thay thế nếu chưa cấp quyền camera.
