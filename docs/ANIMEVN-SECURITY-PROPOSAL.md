# AnimeVN — P2-10: đề xuất riêng, CHƯA triển khai

## Hiện trạng từ mã nguồn

- `Backend/services/d1-account.js`: xác minh JWT HS256, issuer/audience/token_version và TTL 24 giờ; API nhận Authorization Bearer; phản hồi tài khoản no-store. Không suy diễn đã có HttpOnly.
- `Frontend/src/components/Auth.jsx`, `pages/Profile.jsx`, `App.jsx`: lưu/đọc object user gồm token từ localStorage. Nếu JS độc hại chạy cùng origin, token đọc được. Chưa thay đổi cơ chế đăng nhập hay dữ liệu D1.
- Không thấy cấu hình CSP trong mã tracked ở `deploy/pages-worker.js` hoặc `Frontend/public`; chưa kết luận các rule runtime Cloudflare khác. Ứng dụng có iframe YouTube, script IFrame API, ảnh danh mục từ URL HTTPS, gọi Tenrai trực tiếp, inline style động của Motion/Swiper/tsparticles. CSP quá cứng sẽ làm hỏng các chức năng này.

## PR-S1 — phiên HttpOnly (cần duyệt riêng)

1. Thiết kế phiên cùng origin: endpoint sign-in/sign-up trả user public không chứa token, đặt cookie host-only `__Host-animevn_session` với Path=/, Secure, HttpOnly, SameSite=Lax, Max-Age phù hợp TTL. Không log cookie/token hoặc ghi secret vào source. Tách rollout khỏi đợt UX.
2. Khảo sát mọi consumer bearer trong auth, lịch sử, yêu thích, xem sau, hồ sơ, OpenRouter chat, đổi mật khẩu/xóa tài khoản. Dùng đường dẫn API cùng origin; đăng nhập lại/kênh chuyển đổi phiên cũ phải được anh duyệt cụ thể. Không duy trì hai cơ chế vô thời hạn. Định nghĩa endpoint kiểm tra phiên và đăng xuất/revoke trước khi chuyển; không "đăng xuất" chỉ xóa localStorage.
3. Cookie tự gửi theo request: bổ sung bảo vệ CSRF cho mọi thao tác thay đổi trạng thái, kiểm Origin theo origin đã cấu hình và CSRF token phù hợp, giữ JSON-only, không dùng wildcard credentialed CORS. HttpOnly giảm khả năng đọc token, không ngăn mọi XSS.
4. Test fixture DB riêng: login/logout/reload/expiry/token version, hai tài khoản không đọc lẫn, đổi mật khẩu, malformed cookie, cross-origin POST, no-store, không còn token trong JSON/localStorage, Safari iPhone thật. Chưa áp dụng vào D1 production.
5. Rollback từng commit và Pages deployment, kế hoạch tương thích phiên phải được duyệt trước khi chuyển; không rollback thành trạng thái chấp nhận token đã revoke. Không thay secret, migration hoặc dữ liệu thật trong đợt này.

## PR-S2 — CSP (riêng, cần duyệt)

1. Ghi inventory **domain thực tế** trên tất cả route (Home, search, detail, player, auth, chat) và Safari/Chromium, không tự thêm domain ngoài nhu cầu. Kiểm tra CSS động, nguồn font/ảnh, iframe và script chính thức YouTube, Tenrai direct browser, xác thực hiện có.
2. Bắt đầu Content-Security-Policy-Report-Only trên HTML/Worker/Pages response phù hợp; collector nếu có phải tránh lưu token, URL nhạy cảm, nội dung người dùng. Không đặt policy enforce vội. Kiểm tra log violation và test tương thích, riêng iframe hợp lệ; CSP của parent không điều khiển tài nguyên bên trong iframe cross-origin.
3. Đề xuất default-src self, object-src none, base-uri self, frame-ancestors none nếu không có nhu cầu nhúng web. Thiết kế script-src allowlist/nonce/hash, không tự thêm unsafe-eval; connect-src Tenrai chính xác, frame-src YouTube chính xác, img-src theo danh sách domain thực sự cần; style-src phải kiểm tra Motion/Swiper/particle inline trước khi siết. Chỉ chốt allowlist sau đo runtime, đây không phải header sẵn sàng deploy.
4. Khi report-only không còn violation hợp lệ và fixture/browser thật đạt, xin duyệt enforce. Kiểm tra login/Google nếu sau này bật, player iframe/autoplay, HLS chính thức nếu có, AI chat, ảnh, điều hướng, CSS/animations, error fallback. Rollback header bằng revert config riêng. Không mở rộng public video source.

Tài liệu chính thức: [MDN session management](https://developer.mozilla.org/en-US/docs/Web/Security/Authentication/Session_management), [cookie configuration](https://developer.mozilla.org/en-US/docs/Web/Security/Practical_implementation_guides/Cookies), [Cloudflare Pages headers](https://developers.cloudflare.com/pages/configuration/headers/). Chưa bật cookie/CSP hoặc thay đổi đăng nhập/Cloudflare ở PR #5.
