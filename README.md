# Thiệp mời bảo vệ đồ án · Phương Thảo

Website gồm ba trang thiệp Canva, phản hồi RSVP và trang quản trị. Dữ liệu khách và quyền quản trị nằm trong Firebase. Các link có dạng `/?id=...` và trang quản trị dùng `/#/admin`.

## Chạy cục bộ

Cần Node.js 24.12 trở lên. CI dùng Node.js 24 và Java 21 cho Emulator.

```sh
npm ci
npm run dev
```

Mở địa chỉ Vite in ra. Chế độ mặc định cung cấp một thiệp mẫu và trang quản trị thử. Dữ liệu thử ở trình duyệt hiện tại. `/#/assets` hiển thị tài nguyên đã xử lý.

Để dùng dự án thật, chạy `npm run build` rồi `npm run preview`. Máy này đã có cấu hình Web App công khai của `talkshow-checkin` trong `.env.production.local`. Trên máy khác, chép `.env.example` thành `.env.production.local` rồi điền các giá trị tương ứng. Build production kiểm tra dự án, miền Auth, sender ID, app ID và chế độ Firebase trước khi đóng gói.

## Kiểm thử

```sh
npm run lint
npm run format:check
npm test
npx playwright install chromium webkit
npm run test:e2e
npm run test:emulator
npm run build
```

Trên Linux CI dùng `npx playwright install --with-deps chromium webkit`. Đặt `JAVA_HOME` về JDK 21 hoặc 22 khi máy có nhiều JDK. `npm run test:emulator` tự khởi động Auth và Firestore, chạy Rules và E2E trên dự án `demo-capstone`, rồi tự tắt. Kiểm thử không cần tài khoản Firebase thật.

Để thử thủ công trên Emulator, chạy `npm run emulators` cùng `npm run dev:emulator`. Bài E2E tự tạo người dùng và tài liệu quản trị trong dự án `demo-capstone`. Cần build cục bộ phục vụ Lighthouse với Emulator thì dùng `npx vite build --mode emulator --outDir .qa/lighthouse-site`.

## Thiết lập Firebase và GitHub Pages

1. Trong dự án **talkshow-checkin**, kiểm tra phương thức Email/Password tại Authentication → Sign-in method. UID của người dùng có thể lấy ở Authentication → Users.
2. Ở Firestore Database → Data, tạo tài liệu `capstone_invitation/defense-2026/admins/BQX1mDzIwfZ1xFVthRS4IrvL4U62`, thêm trường **boolean** `enabled` với giá trị `true`. Nếu Console yêu cầu tạo tài liệu cha `capstone_invitation/defense-2026`, đặt một trường **boolean** `initialized` với giá trị `false`. Website tự thay bằng thiết lập sự kiện khi xuất bản thiệp đầu tiên hoặc lưu sự kiện.
3. Mở `/#/admin`, đăng nhập bằng tài khoản đã tạo và xuất bản thiệp. Dùng URL GitHub Pages để lấy link có thể gửi cho bạn bè.
4. Đưa source lên repository GitHub. Trong Settings → Pages, đặt Source thành GitHub Actions. Thêm các biến của `.env.example` ở Settings → Secrets and variables → Actions → Variables. Workflow tự đặt chế độ production và dùng thêm `VITE_FIREBASE_MESSAGING_SENDER_ID`. `VITE_FIREBASE_STORAGE_BUCKET` và App Check là tùy chọn.
5. Kiểm tra miền của website tại Authentication → Settings → Authorized domains. Chạy thủ công **Deploy invitation to GitHub Pages**. Workflow đóng gói `dist/` và xuất URL của website.

Tài liệu chính thức về từng bước. [Firebase Email/Password](https://firebase.google.com/docs/auth/web/password-auth), [triển khai Firebase Rules](https://firebase.google.com/docs/rules/manage-deploy), [GitHub Pages qua Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).

## Quyền và dữ liệu

Firestore `(default)` dùng tài liệu `capstone_invitation/defense-2026` cho sự kiện. Các collection con là `invitations`, `responses`, `scheduleTemplates`, `admins` và `capstoneAvatars`. Firebase Lite làm việc trực tiếp với các tài liệu theo nhu cầu. Màn hình quản trị làm mới khi mở, sau khi lưu hoặc khi chọn **Làm mới dữ liệu**.

Bản Rules do chủ dự án cung cấp mở Firestore theo test mode đến 22/12/2026. Quyền đang publish điều khiển việc truy cập production. Bản Rules thay thế trong repo đã qua Emulator và bản sao hiện tại nằm ở `.qa/production-rules/talkshow-checkin.before.rules`. Khi muốn áp dụng bản thay thế, mở Firebase Console → Firestore Database → Rules, đối chiếu bản đang publish với bản sao, rồi áp dụng `firestore.rules`. Bản thay thế chỉ cấp quyền client trong namespace thiệp. Dữ liệu talkshow vẫn nằm tại vị trí cũ. Có thể thêm miễn lập chỉ mục cho `capstoneAvatars.avatarData` tại Firestore → Indexes → Single field nếu project cần tối ưu thêm.

- Link thiệp mang một ID ngẫu nhiên 160 bit. Ai có link của thiệp đang hoạt động đều có thể xem nội dung và ghi hoặc sửa RSVP của link đó. Link không xác minh danh tính thật. Chỉ gửi link riêng tới người nhận.
- Rules chặn khách liệt kê thiệp hoặc phản hồi, sửa nội dung thiệp và sửa quyền quản trị. Một phản hồi dùng cùng document ID với thiệp. Firestore transaction giữ lần gửi đầu tiên khi khách cập nhật.
- Khách đọc cấu hình sự kiện công khai. Tránh lưu thông tin nội bộ trong tài liệu sự kiện hoặc thiệp đã xuất bản. Bản ghi được tải từ máy chủ khi mở link để trạng thái thu hồi có hiệu lực. Trang đã mở có thể vẫn hiển thị nội dung từng tải, nhưng máy chủ từ chối phản hồi mới.
- Lời nhắn nháp lưu theo từng ID trong trình duyệt. Avatar cắt vuông tối đa 384 px, nén WebP hoặc JPEG, giới hạn 80 KiB trước Base64 và 109.251 ký tự data URL. Ảnh nằm trong một tài liệu riêng. Danh sách thiệp truy vấn metadata, ảnh tải theo hàng trong vùng nhìn. Có thể gửi lời chúc với lựa chọn không tham dự.
- Link không hợp lệ về định dạng có màn hình riêng. Với ID đúng định dạng, thiệp không tồn tại, chưa xuất bản và đã thu hồi dùng cùng thông báo để Rules không tiết lộ trạng thái riêng tư.
- Firebase dùng Email/Password. Tài khoản đăng nhập bình thường chưa có tài liệu quyền sẽ không vào dashboard. Ứng dụng không đăng ký quản trị công khai. Không có dịch vụ analytics.

## Dựng lại tài nguyên Canva

Cài Pillow cho Python, PyMuPDF nếu cần đọc lại PDF, và một trình duyệt Playwright. Các tệp Canva gốc do chủ dự án giữ riêng.

```sh
python scripts/inspect_pdf.py
python scripts/extract_assets.py scripts/layers.json
node scripts/render-assets.mjs --inspect
node scripts/render-assets.mjs
python scripts/asset_inventory.py
```

Xem [kiểm kê tài nguyên](ASSET_INVENTORY.md), [phân tích Canva](DESIGN_ANALYSIS.md), [hệ thống thiết kế](DESIGN_SYSTEM.md), [kế hoạch](IMPLEMENTATION_PLAN.md) và [QA](QA_REPORT.md).
