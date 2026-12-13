# Báo cáo QA

## Đối chiếu Canva

Đã đọc ba PNG, ba SVG và phần chữ/font của PDF. Trang khách dùng 20 lớp được tách từ SVG, tổng khoảng 606 KiB. Ảnh so sánh dưới đây được chụp ở 390 px, tắt chuyển động rồi thu về bề rộng chung để đối chiếu. Hàng trên là Canva, hàng dưới là website.

- [Đối chiếu ba section](.qa/comparison.jpg)
- [Thiệp trên điện thoại](.qa/screens/chromium-390.png)
- [Thiệp trên desktop](.qa/screens/chromium-1366.png)
- [Thiệp trên WebKit](.qa/screens/webkit-390.png)
- [Trang quản trị](.qa/screens/admin-1366.png)

Đã sửa avatar bị kéo dọc, chữ ngày giờ chồng lên đường nét Canva, tên radio khi được chọn, và việc tải ảnh ngoài vùng nhìn trong test WebKit. Khoảng cách ở phần RSVP và chữ động có điều chỉnh để phục vụ gõ, chọn và đọc trên điện thoại. Số đếm ngược và nội dung lời chúc khác bản Canva vì được sinh từ dữ liệu và nhập trực tiếp.

## Bộ kiểm thử

| Kiểm tra                             | Kết quả                                              |
| ------------------------------------ | ---------------------------------------------------- |
| TypeScript strict và Vite build      | Qua                                                  |
| ESLint và Prettier                   | Qua                                                  |
| Vitest đơn vị                        | 9 ca qua                                             |
| Playwright Chromium và WebKit        | 20 ca qua, 2 ca chỉ chạy trên Chromium theo chủ định |
| Firestore Rules Emulator             | 6 ca qua                                             |
| Auth, Firestore và E2E trên Emulator | 1 ca qua, gồm hai khách và thu hồi                   |
| Axe trên Chromium                    | 0 vi phạm trong phạm vi WCAG 2.0 A/AA và 2.1 AA      |
| npm audit --omit=dev                 | 0 cảnh báo runtime sau cập nhật Firebase và Zod      |

Đã kiểm tra 360×800, 390×844, 430×932, 768×1024, 1366×768, 1920×1080 và 844×390. Luồng Emulator kiểm tra đăng nhập, lưu nháp, crop ảnh, sửa lịch trình, xem trước, xuất bản, làm riêng phản hồi cho hai khách, sửa RSVP và từ chối link sau thu hồi. Luồng local kiểm tra dài/ngắn, tiếng Việt, emoji, ảnh hỏng, lỗi gửi, nháp sau reload và áp dụng mẫu lịch trình cho hai thiệp.

## Lighthouse mobile

Đo Lighthouse 13.0.1 trên build production chạy cục bộ với Firestore Emulator và một thiệp thử vào 13/12/2026.

| Chỉ số              |  Kết quả |
| ------------------- | -------: |
| Performance         |   75/100 |
| Accessibility       |  100/100 |
| Best Practices      |  100/100 |
| FCP                 | 2,6 giây |
| LCP                 | 5,7 giây |
| Total Blocking Time |    50 ms |
| CLS                 |        0 |

Điểm Performance dưới mục tiêu 90. Tách Auth khỏi phần khách, dùng Firestore Lite và giảm vẽ ngoài viewport đã giảm Total Blocking Time trong vòng đo thứ hai. LCP vẫn là hạn chế chính. [Báo cáo Lighthouse](.qa/lighthouse-mobile.report.html).

## Triển khai

Build chỉ có `index.html`, biểu tượng và assets đã xử lý. Mẫu demo và trang Asset Preview chỉ có trong Vite dev. Workflow GitHub Pages chạy thủ công với biến Firebase hợp lệ.

Đã phục vụ `dist/` dưới đường dẫn con `/capstone-invitation/` trên máy, kiểm tra tải tài nguyên, đường dẫn có query và reload `#/admin`. Đã mở Asset Preview trong Vite và kiểm tra đủ 20 mục.

Ở lần bàn giao đầu, các kiểm tra dùng Firebase Emulator. Chưa có xác nhận trên thiết bị iOS/Android thực, Messenger hoặc Zalo. Ảnh avatar dùng Firestore. Người có link hợp lệ có thể đọc và sửa phản hồi của link đó.

## Tích hợp talkshow-checkin

- Build production dùng cấu hình Web App thật và đã kiểm tra mở, tải lại trang đăng nhập. Chưa kiểm tra đăng nhập tài khoản thật. Kiểm tra chỉ đọc đối với tài liệu phân quyền của UID đã cung cấp trả trạng thái 404. Dữ liệu production chưa ghi qua phiên làm việc này.
- Firestore dùng `capstone_invitation/defense-2026`. Tám ca Rules Emulator xác nhận biệt lập khỏi đường dẫn cũ, chặn tài khoản thường, kiểm tra kích thước avatar, ngăn các thao tác sai quyền và xác nhận nội dung được giữ nguyên trong fixture cũ.
- 11 ca unit, 20 ca Playwright và 1 ca Firebase E2E qua. Hai ca Playwright được đặt chạy trên Chromium. E2E kiểm tra tạo thiệp từ tài liệu cha khởi đầu, ảnh lưu riêng, hai phản hồi độc lập, cập nhật một tài liệu RSVP, dashboard có nút làm mới và thu hồi link.
- Bản Rules test mode được lưu cục bộ tại `.qa/production-rules/talkshow-checkin.before.rules`. Việc publish Rules thay thế được hoãn theo yêu cầu. GitHub Pages đang ở bước chuẩn bị workflow.

### Lighthouse mobile trước và sau

Hai lần chạy cùng Lighthouse 13.0.1, Chromium và dữ liệu Firestore Emulator. LCP vẫn là giới hạn lớn nhất.

| Chỉ số                   |     Trước |       Sau |
| ------------------------ | --------: | --------: |
| Performance              |        75 |        75 |
| Accessibility            |       100 |       100 |
| Best Practices           |       100 |       100 |
| LCP                      |  5,7 giây |  5,7 giây |
| CLS                      |         0 |         0 |
| Dữ liệu tải              |    741 kB |    704 kB |
| JavaScript đầu vào, gzip | 125,06 kB | 100,53 kB |

Giảm dung lượng hai lớp hero, đưa ảnh nền vào thẻ ảnh có fetch priority, dời Zod khỏi JavaScript đầu vào và chỉ chạy đồng hồ khi vùng đếm ngược đang hiển thị. Kiểm tra responsive Chromium và WebKit đều qua. [Lighthouse đầu kỳ](.qa/lighthouse-mobile.report.html) · [Lighthouse sau tích hợp](.qa/lighthouse-phase-next.report.html).
