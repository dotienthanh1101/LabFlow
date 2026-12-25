# LabFlow
**Đồ án Kỹ thuật phần mềm · Quản lý phòng thí nghiệm**

Hệ thống hỗ trợ sinh viên, giảng viên và cán bộ từ lúc tìm phòng thực hành đến khi trả thiết bị. Mỗi lịch và phiếu mượn có mã để tra cứu, người phụ trách có thể xem lịch sử, tình trạng tài sản và số lượt sử dụng.

![Tổng quan](screens/dashboard.png)

**Phạm vi** — Bản demo một cơ sở đào tạo, dùng giờ Việt Nam. Toàn bộ tên và giao dịch mẫu là dữ liệu giả lập. Nhóm thực hiện, lớp và giảng viên hướng dẫn cần được điền theo thông tin môn học.

## 1. Khảo sát và xác định bài toán

Đầu vào là mô tả yêu cầu cho bốn vai trò. Các giả thuyết dưới đây cần kiểm chứng tại cơ sở. Chưa có phỏng vấn hay số liệu đo lường thực địa.

| Giả thuyết hiện trạng | Câu hỏi khảo sát | Minh chứng cần thu |
|---|---|---|
| Lịch phòng nằm ở nhiều bảng riêng | Ai được giữ chỗ? Ưu tiên lớp nào khi trùng giờ? | Lịch một tuần đã ẩn danh |
| Sổ bàn giao khó đối chiếu | Mỗi máy đã có mã riêng chưa? Ai ký nhận? | Mẫu phiếu trắng, quy tắc dán nhãn |
| Chậm phát hiện quá hạn | Thời điểm và kênh nhắc phù hợp là gì? | Quy định mượn trả |
| Sự cố chưa liên kết với phiếu | Ai có quyền xác nhận mất, mở lại thiết bị? | Quy trình bảo trì |
| Báo cáo mất thời gian tổng hợp | Tính lượt theo giờ đặt hay giờ thực dùng? | Mẫu thống kê cuối tháng |

### Kế hoạch xác minh

Phỏng vấn đại diện mỗi vai trò, quan sát một ca nhận và trả thiết bị, sau đó cho người dùng tự hoàn thành kịch bản ở mục 13. Ghi nhận thời gian thao tác, số nhầm lẫn và mức độ hoàn thành từng bước. Không đưa dữ liệu nhận diện cá nhân vào báo cáo.

### Mục tiêu nghiệm thu

- Hai yêu cầu chồng thời gian trên một phòng chỉ có một yêu cầu thành công.
- Cán bộ đối chiếu được mã tài sản trước cả hai lượt bàn giao.
- Người mượn biết hạn trả và kết quả xử lý khi đăng nhập.
- Báo cáo truy được số lượt theo từng phòng, từng mã máy và khoảng ngày.

## 2. Đặc tả yêu cầu phần mềm (SRS)

| Mã | Tác nhân và yêu cầu | Điều kiện nghiệm thu |
|---|---|---|
| FR01 | Mọi người đăng nhập và cập nhật hồ sơ | Sai mật khẩu nhận 401. Đổi mật khẩu thu hồi các phiên. |
| FR02 | Quản trị tạo, sửa, đổi quyền và khóa tài khoản | Email duy nhất, không tự khóa, không cấp quyền qua hồ sơ. |
| FR03 | Cán bộ quản lý phòng | Tên duy nhất, sức chứa dương, ngăn thay đổi ảnh hưởng lịch còn hiệu lực. |
| FR04 | Sinh viên, giảng viên đặt phòng | Chỉ nhận lịch tương lai, đủ chỗ, có đề xuất thay thế. |
| FR05 | Giảng viên quản lý nhóm | Chọn sinh viên đang hoạt động. Chỉ chủ nhóm sửa được. |
| FR06 | Cán bộ xét lịch và phiếu | Chỉ duyệt yêu cầu đang chờ và còn hạn. Người gửi nhận thông báo. |
| FR07 | Cán bộ quản lý thiết bị | Tìm theo mã, tên, phòng. In QR. Tạm ngưng khi bảo trì. |
| FR08 | Người dùng lập phiếu, cán bộ giao và nhận | Một phiếu mở mỗi máy. Sai mã từ chối thao tác. Có giờ giao, giờ trả. |
| FR09 | Mọi người báo mất hoặc hỏng | Chặn cho mượn tới khi cán bộ đóng sự cố. |
| FR10 | Mọi người xem thông báo | Nhắc trước 24 giờ, cảnh báo quá hạn, đánh dấu đã đọc. |
| FR11 | Cán bộ xem báo cáo | Chọn 7 hoặc 30 ngày, tải XLSX, in hoặc lưu PDF. |
| FR12 | Quản trị cấu hình | Mỗi lịch từ 1 đến 24 giờ tối đa, hạn mượn từ 1 đến 365 ngày. |

### Yêu cầu phi chức năng

- Phân quyền ở API. Mật khẩu băm Argon2, cookie phiên HttpOnly, SameSite Strict, hiệu lực 12 giờ.
- Giao dịch PostgreSQL, khóa hàng khi thay đổi tài nguyên, kiểm tra trùng ngay ở cơ sở dữ liệu. Dữ liệu thời gian có múi giờ.
- Giao diện tiếng Việt trên máy tính và điện thoại. Có phương án nhập mã khi thiếu camera. Trình duyệt tải lại dữ liệu sau 30 giây.
- Chưa xác định SLA và tải đồng thời thực tế. Trước khi triển khai toàn trường cần đo tải và thời gian đáp ứng theo quy mô khảo sát.

## 3. Biểu đồ ca sử dụng

![Use Case](01-UseCase.svg)

Sơ đồ trình bày các trách nhiệm chính. Quản trị có thêm quyền cán bộ. Cán bộ và quản trị cũng có thể gửi yêu cầu trong bản demo. Giảng viên có thể dùng luồng mượn và báo sự cố như sinh viên.

**UC01 — Đăng ký thực hành.** Người đã đăng nhập chọn phòng, thời gian và số người. Giảng viên có thể gắn nhóm. Khi gửi thành công hệ thống giữ chỗ và thông báo cho cán bộ. Khi không đủ chỗ, người dùng chọn phòng khác. Khi trùng lịch, người dùng có thể chọn khung giờ gợi ý rồi gửi lại.

**UC02 — Bàn giao.** Cán bộ chọn phiếu đã duyệt, quét nhãn và đối chiếu mã. Hệ thống ghi thời điểm giao. Nếu sai mã, hết hạn hoặc thiết bị có sự cố thì giữ nguyên trạng thái.

## 4. Hoạt động đặt phòng

![Activity](02-Activity.svg)

Khoảng sử dụng tính từ lúc bắt đầu đến ngay trước thời điểm kết thúc. Vì vậy ca 08–09 giờ có thể liền kề ca 09–10 giờ. Yêu cầu chờ duyệt đã chiếm lịch. Từ chối hoặc hủy sẽ giải phóng chỗ. Không thể hủy lịch đã duyệt sau khi bắt đầu.

**Gợi ý.** Lọc phòng hoạt động, đủ chỗ. Với mỗi phòng, giữ nguyên độ dài yêu cầu, duyệt tuần tự lịch đang giữ chỗ theo giờ bắt đầu. Khi gặp xung đột, dời giờ đến cuối ca đó. Xếp kết quả theo thời điểm trống rồi sức chứa tăng dần. Máy chủ kiểm tra lại khi gửi.

## 5. Trình tự duyệt phòng

![Sequence](03-Sequence.svg)

Máy chủ khóa bản ghi phòng trước khi kiểm tra sức chứa. Ràng buộc loại trừ tại PostgreSQL là bước kiểm soát cuối khi nhiều người gửi yêu cầu. Nếu xảy ra xung đột, API trả 409 và giao diện tải lại lịch.

Người nhận thông báo gồm chủ lịch và thành viên nhóm tại thời điểm xử lý. Người dùng khác xem được khung giờ bận, còn thông tin người đặt được giới hạn theo quyền.

## 6. Trình tự mượn và trả

![Sequence Loan](06-LoanSequence.svg)

**Vòng đời phiếu** — Chờ duyệt → Đã duyệt → Đang mượn → Đã trả. Quá hạn được xác định khi đã giao, chưa trả và thời điểm hiện tại vượt hạn. Phiếu chờ duyệt có thể bị từ chối. Phiếu chưa bàn giao có thể hủy.

**Ngoại lệ** — Báo hỏng khóa việc giao mới, vẫn tiếp nhận máy trả về. Xác nhận mất sẽ đóng phiếu đang mượn ở trạng thái mất và hủy các yêu cầu chưa giao. Cán bộ chỉ đóng sự cố khi đã xử lý hoặc tìm lại thiết bị.

## 7. Thiết kế lớp

![Class](04-Class.svg)

Đây là mô hình lớp nghiệp vụ. Trong mã, các DTO Pydantic kiểm tra đầu vào. Hàm FastAPI đảm nhiệm các thao tác. Các quan hệ lưu trữ cụ thể nằm trong ERD. Trạng thái quá hạn và tình trạng sẵn sàng được tính từ dữ liệu gốc để tránh lưu trùng.

## 8. Thiết kế cơ sở dữ liệu

![ERD](05-ERD.svg)

Mũi tên đi từ bảng được tham chiếu sang bảng chứa khóa ngoại. Quan hệ một–nhiều, ngoại trừ ràng buộc bổ sung trên các trạng thái đang mở. Bảng members tách quan hệ nhiều–nhiều giữa nhóm và sinh viên. Settings có một hàng cấu hình. DDL đầy đủ tại backend/schema.sql.

Chỉ mục duy nhất có điều kiện trên loans và incidents giới hạn một phiếu mở và một sự cố mở mỗi máy. Bảng bookings dùng GiST với btree_gist để so sánh đồng thời mã phòng và khoảng thời gian.

## 9. Kiến trúc phần mềm

| Thành phần | Nhiệm vụ | Tệp chính |
|---|---|---|
| React và Vite | Điều hướng, biểu mẫu, gợi ý, biểu đồ | frontend/src.jsx |
| FastAPI | Session, phân quyền, chuyển trạng thái, thông báo | backend/main.py |
| PostgreSQL | Ràng buộc, giao dịch, lịch sử | backend/schema.sql |
| Psycopg | Kết nối, khởi tạo, dữ liệu mẫu | backend/db.py |
| ZXing, QRCodeSVG | Nhận dạng mã và in nhãn | frontend/src.jsx |
| ExcelJS và trình duyệt | Ghi bảng tính, in PDF | frontend/src.jsx |

Sau khi build, FastAPI phục vụ cả giao diện và API cùng địa chỉ. Khi phát triển, Vite chuyển tiếp đường dẫn /api tới cổng 8010. Trình duyệt chỉ nhận dữ liệu phù hợp với phiên đăng nhập.

### Giao tiếp HTTP

- POST /api/login và /api/logout quản lý phiên. GET /api/state cung cấp dữ liệu hiển thị.
- POST /api/users, /api/teams, /api/rooms, /api/devices tạo mới khi thiếu id và sửa khi có id.
- POST /api/bookings và /api/loans tạo yêu cầu. POST /api/{kind}/{rid}/action chuyển trạng thái.
- POST /api/incidents tạo sự cố. POST /api/incidents/{rid} cập nhật cách xử lý.
- POST /api/profile, /api/settings và /api/read cập nhật hồ sơ, cấu hình và thông báo.
- Swagger tại /docs có schema và ví dụ kiểu dữ liệu. 401 là thiếu phiên, 403 sai quyền, 404 không tìm thấy, 409 xung đột và 422 dữ liệu không hợp lệ.

### Cách tính báo cáo

Đếm lịch đã duyệt có giờ bắt đầu trong kỳ và đã đến giờ. Lượt mượn tính theo thời điểm thực giao, kể cả máy đã trả. Kỳ báo cáo tính theo ngày Việt Nam, bao gồm hôm nay. Số lịch chỉ phản ánh lịch đăng ký, chưa xác minh người dùng có đến phòng.

## 10. Thiết kế giao diện

Điều hướng bên trái chia theo nghiệp vụ. Bảng điều khiển đưa các số liệu và lịch gần nhất lên đầu. Trên màn hình hẹp, thanh bên thu vào nút trình đơn. Trạng thái có nhãn chữ bên cạnh màu để dễ nhận biết.

![Kho thiết bị](screens/devices.png)

Bộ màu gồm xanh đậm #151E36 cho điều hướng, tím #604FDA cho hành động chính và xanh ngọc #20B9A2 cho dữ liệu so sánh. Phông Segoe UI, cỡ nội dung 14 px. Bản dựng vector trang tổng quan có thể nhập vào Figma từ Figma-Dashboard.svg.

## 11. Biểu mẫu đặt phòng

![Đặt phòng](screens/booking.png)

Biểu mẫu cho người dùng chọn đề xuất trước khi xác nhận. Giao diện thể hiện giờ theo GMT+7. Thông tin nhóm chỉ hiển thị trong biểu mẫu của giảng viên. Trên điện thoại, bảng dài cho phép cuộn ngang bên trong khung.

## 12. Kiểm thử và nghiệm thu

| Ca | Nội dung | Kết quả thực thi |
|---|---|---|
| T01 | Phiên, sai mật khẩu, sinh viên sửa cấu hình | Đạt |
| T02 | Sức chứa, lịch trùng, liền kề, duyệt, hủy, thông báo | Đạt |
| T03 | Hai yêu cầu cùng một phòng và thời điểm | Đạt, một 200 và một 409 |
| T04 | Giảng viên tạo nhóm, sinh viên nhận lịch nhóm | Đạt |
| T05 | Mượn trùng, sai bước, sai mã, bàn giao, trả, mượn lại | Đạt |
| T06 | Báo hỏng, chặn mượn, sửa và mở lại | Đạt |
| T07 | Cấu hình, tạo, đổi vai trò, khóa tài khoản | Đạt |
| UI01 | Edge đăng nhập bốn vai trò, mở các mục điều hướng | Đạt |
| UI02 | Mở nhãn QR, biểu mẫu, kiểm tra tràn ngang ở 390 px | Đạt |
| UI03 | Tải và đọc lại XLSX, in PDF bằng Edge | Đạt |
| UI04 | Đọc TB-001 từ video mô phỏng nhãn QR trong màn hình nhận trả | Đạt |

Pytest chạy trên schema riêng, dùng dữ liệu mẫu, xóa schema thử nghiệm khi kết thúc. Script Playwright chạy trên máy chủ demo. Có thể lặp lại bằng hướng dẫn README. Bộ Postman dùng cookie và biến collection. Không chạy collection tạo dữ liệu trên máy chủ chính thức.

### Kiểm thử thủ công còn lại

- Dùng camera thật đọc mã in với điều kiện sáng khác nhau. Thử từ chối quyền camera và nhập mã thủ công.
- Xác minh chính sách phê duyệt chéo, quá hạn và bồi thường khi mất máy với cán bộ nhà trường.
- Đo thời gian phản hồi với dữ liệu nhiều học kỳ. Kiểm tra sao lưu và phục hồi trước khi vận hành thực tế.

## 13. Kịch bản trình diễn và kết luận

| Thời lượng | Thao tác | Kết quả cần thấy |
|---|---|---|
| 1 phút | Đăng nhập quản trị, mở tổng quan và kho | Biểu đồ, mã máy, lịch sắp tới |
| 2 phút | Giảng viên tạo nhóm với sinh viên demo. Đặt A101 ngày mai 09–11 giờ | Lịch chờ duyệt |
| 1 phút | Sinh viên chọn cùng phòng 10–11 giờ | Gợi ý đổi giờ hoặc phòng |
| 2 phút | Sinh viên mượn TB-011. Cán bộ duyệt lịch và phiếu, nhập mã TB-011 | Lịch đã duyệt, máy đang mượn |
| 1 phút | Cán bộ nhận trả, báo hỏng và cập nhật sửa chữa | Máy ngừng cho mượn tới khi xử lý |
| 1 phút | Xem thông báo, lọc báo cáo, xuất Excel và lưu PDF | Dữ liệu theo thao tác đã thực hiện |

Nếu tài nguyên trên đã bận từ lần diễn tập trước, chọn phòng, giờ hoặc mã máy còn trống. Dùng các hồ sơ trình duyệt riêng để duy trì nhiều phiên đăng nhập.

### Kết luận

Bản demo triển khai quy trình từ đăng ký đến đối chiếu thiết bị và xuất báo cáo. Các quyết định cần thống nhất thêm gồm quyền tự duyệt của cán bộ, thời gian giữ phiếu chờ, kênh thông báo và định nghĩa tần suất sử dụng. Hiện phiếu chưa giao đã quá hạn vẫn giữ máy cho đến khi hủy hoặc từ chối. Thông báo xuất hiện trong ứng dụng. Chưa tích hợp email, SSO, kiểm kê vật lý hay tính phạt.

Trước khi mở rộng, ưu tiên phân trang, lưu vết người phê duyệt, quản lý phiên bản lược đồ, giới hạn đăng nhập và phân tách quyền dịch vụ cơ sở dữ liệu.
