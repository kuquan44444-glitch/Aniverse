# Aniverse – thay MongoDB bằng Cloudflare D1

## Phạm vi

API tài khoản Pages/Workers dùng `Backend/services/d1-account.js` và migration SQL `Backend/migrations/0001_d1_account.sql`; không phụ thuộc MongoDB trong đường chạy Pages. Không xóa hay tự động chuyển dữ liệu MongoDB vì chưa có quyền truy cập cơ sở dữ liệu nguồn. D1 mới bắt đầu trống. Khi người dùng cung cấp quyền xuất dữ liệu Mongo, cần kế hoạch đối chiếu ID/tài khoản, sao lưu, nhập riêng từng bảng và xác minh số lượng trước khi chuyển hẳn; không nhập mật khẩu dạng rõ. Dữ liệu bcrypt cũ cần cơ chế chuyển đổi xác thực an toàn hoặc luồng đặt lại mật khẩu, không thể coi hash bcrypt là hash PBKDF2.

## Cấu hình

- `DB`: D1 database binding.
- `AUTH_SECRET`: bí mật ngẫu nhiên ít nhất 32 byte; dùng làm khóa ký phiên và pepper mật khẩu phân tách miền. **Không thay đổi hoặc mất bí mật này** nếu chưa có phương án quay vòng/đặt lại mật khẩu và phiên tương thích; không lưu vào frontend/Git.
- `OPENROUTER_API_KEY`: secret máy chủ tùy chọn. Khi chưa cài đặt, API chat trả 503 rõ ràng. Khi cài đặt, chỉ dùng `openrouter/free`, OpenRouter chọn mô hình miễn phí khả dụng; không tự chuyển sang mô hình trả phí. Lịch sử thuộc từng tài khoản, lấy 16 tin gần nhất từ D1 thay cho lịch sử không đáng tin từ client. Giới hạn 30 lượt/10 phút/tài khoản và 4.000 ký tự/tin. API chỉ gửi yêu cầu người dùng bấm gửi kết hợp lịch sử liên quan đến OpenRouter.
- Không yêu cầu Google OAuth khi chưa có cấu hình/luồng xác thực thực tế.
- Mật khẩu mới tối thiểu 8 ký tự, tối đa 128; PBKDF2-SHA256 100.000 vòng với salt 16 byte và pepper HMAC (giới hạn Workers), không lưu mật khẩu rõ. Token HS256 có hạn 24 giờ và kiểm tra `token_version` tại D1; đổi mật khẩu thu hồi token cũ.
- Frontend hiện sử dụng bearer token do API trả về để tương thích luồng cũ. Đây chưa phải thiết kế cookie HttpOnly; nên nâng cấp riêng và rà soát XSS trước khi mở rộng sản phẩm.
- Đổi mật khẩu API: PUT hoặc POST `/api/auth/password`, bearer token, JSON `{"currentPassword":"…","newPassword":"…"}`; trả `data` chứa token mới. Giao diện hiện tại chưa có form đổi mật khẩu.
- API chỉ nhận yêu cầu cùng origin; API tài khoản trả Cache-Control no-store. Tên người dùng/email duy nhất. D1 parameter binding và ràng buộc FK, kiểm tra chủ sở hữu cho tất cả danh sách riêng tư. Xóa tài khoản xóa luôn dữ liệu liên quan trong cùng batch.
- D1 mới không dùng các bảng nguồn stream của Mongo. Catalog Tenrai xử lý thông tin và liên kết chính thức riêng.

## Kiểm thử

`node --test Backend/test/d1-account.test.js` chạy bằng Node 24 với SQLite thực tế giả lập API D1. Bao gồm tạo tài khoản, đăng nhập, mật khẩu, phân quyền, danh sách, lịch sử, giới hạn tần suất, xóa tài khoản và OpenRouter miễn phí (mock; không gọi API thật). Cần nghiệm thu D1 live bằng tài khoản thử và xóa tài khoản thử sau đó; chưa có dữ liệu Mongo để xác nhận di trú.
