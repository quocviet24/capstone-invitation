# Kế hoạch triển khai

| Giai đoạn                  | Trạng thái | Bằng chứng                                                                                               |
| -------------------------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| 0. Kiểm kê workspace       | Verified   | Ba bộ SVG/PNG và PDF Canva. Ba skill khớp lockfile. Node 24, npm 11, Python 3.12. Workspace chưa có Git. |
| 1. Trích xuất Canva        | Verified   | 20 lớp, quy trình Python và Playwright, phân tích và Asset Preview.                                      |
| 2. Khởi tạo dự án          | Verified   | React, TypeScript strict, Vite, ESLint, Prettier và bộ test.                                             |
| 3. Dựng ba trang           | Verified   | Đối chiếu PNG ở 390 px và kiểm tra bảy viewport trên Chromium, WebKit.                                   |
| 4. Chuyển động và RSVP     | Verified   | Motion, giảm chuyển động, nháp, lỗi gửi, thành công và cập nhật.                                         |
| 5. Quản trị và cá nhân hóa | Verified   | Editor, crop ảnh, xem trước, xuất bản, cài đặt, mẫu lịch trình và phản hồi.                              |
| 6. Firebase và Rules       | Verified   | Bộ Rules Emulator và luồng Auth/Firestore với hai thiệp.                                                 |
| 7. Kiểm thử tổng thể       | Verified   | Unit, Chromium, WebKit, ảnh đối chiếu, axe, Lighthouse và audit runtime.                                 |
| 8. Chuẩn bị triển khai     | Completed  | Build, CI, workflow Pages thủ công, README. Production chờ cấu hình và cho phép.                         |

Triển khai production cần cấu hình thực tế và sự cho phép của chủ dự án.

## Bàn giao theo giai đoạn

- Kiểm kê và trích xuất. Xem `scripts/extract_assets.py`, `scripts/render-assets.mjs`, `scripts/layers.json`, `ASSET_INVENTORY.md`, `DESIGN_ANALYSIS.md` và `DESIGN_SYSTEM.md`. Dữ liệu trung gian nằm trong `.qa/canva/`.
- Website và quản trị. Xem `src/invitation/`, `src/admin/` và `src/domain.ts`. Ảnh đối chiếu nằm trong `.qa/screens/`. Thiệp mở trực tiếp vào trang đầu.
- Firebase. Xem `src/services/`, `firebase.json`, `firestore.rules` và `tests/rules/`. Dữ liệu phát triển mặc định cục bộ. Luồng Firebase đã chạy trên Emulator.
- QA và triển khai. Xem `QA_REPORT.md`, `README.md` và `.github/workflows/`. Build production cần các biến Firebase khi đưa lên Pages.

## Tích hợp talkshow-checkin

| Hạng mục                             | Trạng thái | Bằng chứng                                                                                                           |
| ------------------------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------- |
| Cấu hình Web App                     | Verified   | Giá trị công khai trong `.env.production.local`; build và trang đăng nhập production cục bộ chạy được.               |
| Namespace, avatar và làm mới dữ liệu | Verified   | Firestore Lite lưu ở `capstone_invitation/defense-2026`; avatar riêng; tải lại khi mở, lưu hoặc bấm Làm mới dữ liệu. |
| Tài khoản quản trị                   | Pending    | UID đã có trong yêu cầu; kiểm tra chỉ đọc cho thấy hồ sơ `admins/<uid>` của website chưa tồn tại.                    |
| Rules trên production                | Deferred   | Bản đang dùng được sao lưu. Bản thay thế qua 8 ca Emulator. Giữ Rules hiện tại theo yêu cầu.                         |
| Trình duyệt và hiệu năng             | Verified   | 20 ca Playwright, 11 ca unit, 1 luồng Firebase E2E. Lighthouse mobile giữ 75/100 và giảm dữ liệu tải.                |
| GitHub Pages                         | Prepared   | Workflow thủ công có cấu hình cho talkshow-checkin. URL chia sẻ cần repository Pages.                                |
