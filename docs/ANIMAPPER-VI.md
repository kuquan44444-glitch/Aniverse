# Aniverse – Việt hóa và kết nối danh mục AniMapper

Nền: main `883b5e9fead59d0e2b92ff3b575d66a53cfde6bb`.

## Phạm vi

- Việt hóa nhãn giao diện (điều hướng, tìm kiếm, bộ lọc, đăng nhập, hồ sơ, lịch sử, trình phát, trợ lý, thông báo), giữ nguyên khóa API và mã định danh. Tiêu đề riêng và nội dung từ provider được ưu tiên theo bản tiếng Việt có sẵn; không tự đặt bản dịch nếu nguồn thiếu.
- Thêm lựa chọn AniMapper trong trang Tìm kiếm. Nguồn cũ vẫn mặc định để không thay đổi luồng đã có. Lớp AniMapper chỉ gọi `search` và `metadata`; dữ liệu được chuyển sang cấu trúc thẻ/chi tiết Aniverse, dùng ID riêng dạng `animapper-<id>`.
- Không gọi endpoint lấy stream, không chuyển hướng sang media nguồn, không sửa proxy cũ. Nút phát của dữ liệu chỉ có metadata bị vô hiệu hóa, kể cả URL xem tập được mở trực tiếp. Các bộ lọc cũ không áp dụng cho AniMapper và được disable khi chọn nguồn này.
- Cache metadata 5 phút, gộp request đồng thời, giới hạn 45 request/phút trên từng tiến trình, timeout 8 giây. Không tự theo redirect. Trên serverless nhiều instance, giới hạn ở provider vẫn phải được tôn trọng; cơ chế này không phải bộ giới hạn phân tán.

## Trạng thái nguồn tại ngày 22/12/2026

Tài liệu: https://animapper.net/docs/api/api-search/ và https://animapper.net/docs/api/api-metadata/.

Kiểm tra URL HTTPS thực tế ở endpoint search trả HTTP 301 cùng Location chuyển về trang chủ HTTP của tên miền, không phải JSON. Khi theo chuyển hướng để quan sát, client nhận HTML. Các thử nghiệm metadata/autocomplete cũng không nhận JSON. Không khẳng định nguyên nhân do server đã dừng hay do môi trường mạng. Cần URL API đang hoạt động và quyền sử dụng nội dung phát trước khi nghiệm thu luồng xem anime thật.

## Kiểm thử

- `node --test Backend/test/animapper.test.js` (7 kiểm tra với dữ liệu mô phỏng).
- `cd Frontend && npm ci && npm run build`.
- Smoke test browser với dữ liệu trung tính: chạy Vite preview ở localhost:4183, cài Playwright để chạy `node Frontend/test/animapper-browser.mjs` từ thư mục dự án. Khi cần dùng Chromium cài sẵn, truyền `CHROMIUM_PATH`. Tất cả request media bên ngoài bị chặn trong test.
- Không deploy hoặc kiểm thử video nguồn thật trong đợt này.
