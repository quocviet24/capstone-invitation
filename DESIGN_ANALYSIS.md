# Phân tích Canva

Ba tệp PNG 2430 × 4320 được đối chiếu theo thứ tự 1–3. Ba SVG xuất 1080 × 1920 có viewBox 810 × 1440. Ảnh nền bầu trời, khung vé và hoa được dùng lại giữa các trang. Tệp SVG lần lượt có 85/81/86 clipPath và 12/1/7 mask. Chữ SVG chủ yếu là path theo từng glyph.

PDF gồm ba trang 810 × 1440. Tên font đọc từ PDF gồm BONGGIODISPLAYTYPEFACE, SlightChance-Regular và Bricolage Grotesque 18pt Regular/Bold. Giao diện dùng đường nét Canva cho tiêu đề, khung tên và cụm ngày mặc định. Nội dung thay đổi dùng Barlow Condensed và Bricolage Grotesque phục vụ chữ tiếng Việt.

- Trang 1. Chữ nền Canva và hoa nằm dưới Polaroid nghiêng. Chân dung gốc có mask cắt ở viền trong và tên được đặt trên một lớp riêng. Ngày, giờ và địa điểm là dữ liệu sự kiện có thể đổi.
- Trang 2. Nền, hoa, vé và avatar cảnh đồi được giữ theo lớp. Viền vé trên/dưới có lỗ bán nguyệt và góc lõm. Lịch trình dài thay đổi chiều cao giữa vé.
- Trang 3. Bốn vé đếm ngược, giấy viết răng cưa, lựa chọn RSVP và mèo trên cỏ nằm theo trật tự Canvas. Nhãn và nội dung nhập là điều khiển HTML.

Trình trích xuất lưu SHA-256, kích thước ảnh, biến đổi, màu fill và vị trí lớp vào báo cáo JSON cục bộ. Raster được kết xuất trong viewBox 810 × 1440 rồi mới cắt theo bounding box, để mask của khung tên và mèo giữ đúng kích thước. Ảnh đã che khuất bởi khung không được tái tạo. Cụm ngày, lời mời, lịch trình và RSVP được so sánh với PNG gốc ở 390 px sau khi tắt hiệu ứng.
