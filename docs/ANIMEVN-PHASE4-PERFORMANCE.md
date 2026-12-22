# AnimeVN — Đợt 4: tối ưu hiệu năng (P2-05, P2-06)

## Phạm vi và nền

- `feat/animevn-cloudflare` production `26786f8a2155f8c0fceb55e68055b7994eec4d1a`; PR #1 `38e021b`, PR #2 `587a0a3`, PR #3 `6581a650a93f49209c945976a9b26b8d52499573` vẫn mở. PR #4 nối riêng trên PR #3.
- Không thay đổi nguồn phát, UI theme/layout, hiệu ứng gốc, D1, auth, Worker, LICENSE, dependency, giá trị API hoặc deploy. Chưa làm Đợt 5 (bao gồm history Back của chat, 404, phân trang tìm kiếm, đề xuất thật, branding).

## Tái hiện và số đo

Chromium fixture cùng kích thước 390/1365 px, build Vite production có `VITE_BACKEND_URL=https://animevn.pages.dev`, chặn tất cả mạng bên ngoài và dùng dữ liệu test.

| Kiểm tra | PR #3 trước | Sau |
|---|---:|---:|
| Hàng 3 phim official, DOM slides | 9 | 3 (giảm 6, 66.67%) |
| Lịch sử AI GET khi vào Home đã đăng nhập | 1 | 0 |
| Request tenor.com/embed.js | 1 | 0 |
| JS entry raw/gzip (kB) | 885.61 / 275.18 | 669.23 / 218.25 |
| JS entry so baseline audit 846.86 kB raw | +4.58% ở PR #3 | -20.98% |
| JS entry so PR #3 | — | -24.43% raw, -20.69% gzip |

Ngưỡng kế hoạch 846.86 × 0.8 = **677.488 kB**, entry mới 669.23 kB: đạt. Không dùng manualChunks để giấu kích thước; lazy import theo chức năng thực. Với reduced motion khi vào Home, browser chỉ tải entry JS, không tải particle/chat/route phụ. Với chuyển động bình thường, engine sao được nạp sau idle: chunk 151.27 kB raw/43.65 gzip, cộng entry = khoảng 820.50 kB raw, giảm khoảng 7.35% so với entry cũ nếu tính cả engine (không tính ảnh/CSS). Đây là kích thước mã build, **không** phải thời gian tải thật/CWV.

Các chunk theo nhu cầu: AiChat 11.91 kB, Search 18.99 kB, Anime 30.24 kB, Category/Genre/Producer khoảng 1.8 kB mỗi route, player official 12.30 kB và legacy player 662.01 kB (chỉ route tương ứng). Không thay đổi logic player. Không dựa vào đo Lighthouse/INP/LCP giả lập.

## File và thay đổi

- `Frontend/src/components/AnimeCards.jsx`: bỏ Array(3).fill(); 2–6 phim luôn là danh sách hữu hạn, 7+ chỉ loop khi số thẻ lớn hơn sức chứa thật (đo ResizeObserver, tính cả thẻ hiển thị một phần). `watchOverflow` khóa khi hàng đã vừa màn hình. Autoplay vẫn giữ delay 2200ms, speed 500ms, chỉ chạy khi visible, không hover/touch/reduced/hidden và không locked; giữ card, khoảng cách 30, ảnh, hover, action, kích thước, vuốt và gradient như cũ.
- `Frontend/src/App.jsx`: lazy AiChat, Category, Genre, Anime, Producer, Search, UnavailableEpisodes; Home nguyên dạng, player/Profile vốn đã lazy. Suspense dùng loader hiện hành; chat giữ mounted sau lần đầu để không mất bản nháp/typing khi đóng. Lịch sử chỉ gọi lúc mở chat và có token, không gọi lúc đóng hoặc đăng nhập trên Home. Không thay xử lý pushState/Back (Đợt 5).
- `Frontend/src/redux/apifetch/aiChatSlice.js`: guard không fetch history trùng khi thao tác đang chạy; reset **chat state** trước paint khi token thay đổi, ignore kết quả request ID cũ (lịch sử/trả lời/xóa) để không hiển thị nhầm tài khoản hoặc ghi đè câu trả lời đang gửi. Không đổi cơ chế auth, không truy cập D1.
- `Frontend/src/components/SparkleEffect.jsx`: lazy engine sau idle khi trang visible/motion allowed, giữ 60 fps, 3 sao/lần bấm, màu, opacity, size, speed, shape gốc. Pause/resume dựa vào cả visibility và prefers-reduced-motion; dừng cả tạo hạt khi pause. Không thay đổi animation trang/card.
- `Frontend/index.html`: bỏ script Tenor vì tìm toàn `Frontend/src`, `Frontend/public`, HTML và backend không có markup/integration Tenor (chỉ một thẻ script); baseline browser thực sự request, sau 0.
- `Frontend/test/dependency-carousel-browser.mjs`: giữ kiểm tra 8 carousel cả hai viewport, chuyển next/prev, touch/mouse thật mẫu, kích thước, autoplay; cập nhật assertion official 3 thay 9, hàng vừa desktop locked thay vì ép loop. Gesture desktop dùng hàng dài có thể cuộn, mobile vẫn kiểm tra official next/prev.
- `Frontend/test/performance-lazy-browser.mjs`: đối chiếu baseline và bản sửa, request chunk, chat draft, GET history, route cold, số thẻ 2–6 ở hai viewport khi resize, warning Swiper, tạo sao, pause/resume.
- `Frontend/test/chat-session-reducer.test.mjs`: kiểm thử state chat reset/late callback, điều kiện fetch trùng, không có tài khoản thật.

## Kiểm thử

Môi trường Node 24.24.0; Playwright/Chromium headless, fixtures có CORS, không dùng dữ liệu người dùng. Đo kích thước trên cùng cấu hình:

| Lệnh | Kết quả |
|---|---|
| `node --test Backend/test/*.test.js` | baseline 32/32 PASS; bản sửa 32/32 PASS |
| `Frontend: node --test test/chat-session-reducer.test.mjs` | 1/1 PASS |
| `Frontend: VITE_BACKEND_URL=https://animevn.pages.dev npm run build` | PASS trước và sau, size nêu trên |
| `Frontend/node_modules/.bin/esbuild deploy/pages-worker.js --bundle --format=esm --platform=browser --outfile=/tmp/p4-worker.js` | PASS, SHA256 8189586b9080221e05b31c05b15e39588b87b5430c5cd925acaa27fdd50987b1, không đổi |
| `Frontend: npm run lint` | PR #3 52 → 45 (32 errors + 13 warnings) còn lỗi ngoài phạm vi, exit 1; ESLint riêng 7 file JS/JSX/MJS thay đổi: exit 0 |
| `npm audit --omit=dev --json` (root / Frontend / Backend) | root 0, Frontend 0 (exit 0), legacy Backend 11 (exit 1: 3 critical, 6 high, 2 moderate; ghi rõ ở PR #2); không đổi dependency |

Đã chạy Vite preview, `node test/<script>-browser.mjs` với môi trường Chromium. Bản đầu Đợt 4: test mới phát hiện canvas bị engine ghi đè inline visibility, dù animation đã pause. Debug xác minh actual pause=true, media reduce=true nhưng style canvas chưa ẩn; sửa chỉ đặt visibility trên host, tắt click khi pause, chạy lại test mới trên build cuối (PASS). Các test hồi quy còn lại chạy trên build đầu của Đợt 4 trước sửa riêng visibility/click của particle; build cuối có test mới xác nhận cả click/pause/resume và route lạnh, không đổi logic route/carousel/chat ngoài chỉnh indent. Không bỏ assertion để lách lỗi.

| Script | Nhóm đạt |
|---|---:|
| performance-lazy (mới, build cuối) | 4 |
| dependency-carousel (cập nhật đúng contract) | 2 |
| dependency-axios | 1 |
| official-player-status | 9 |
| official-episodes | 2 |
| scroll-regression | 7 |
| tenrai | 2 |
| account-avatar | 2 |
| route-loading | 14 |
| **Tổng nhóm hiện hành** | **43** |

`animapper-browser.mjs` FAIL exit 1 dòng 25: actual tenrai, expected legacy (giống nền PR #1–3). Không sửa hoặc xóa test cũ. Direct watch vẫn 0 request Home lúc vào thẳng; unsupported ID không tải chunk legacy, không gọi API 410; Home hiện hero/source sớm, Back/TTL giữ vị trí, partial fallback và retry vẫn đạt cả 390/1365px.

## Chưa kiểm / rollback

- Chưa đo CWV/LCP/INP thực tế hoặc kết luận tốc độ mạng của khách; chưa nghiệm thu iPhone Safari thật, video phát thật, 4K/màn hình cực rộng hoặc tất cả thao tác gesture thực tế. Chỉ đo build cùng cấu hình và test fixture trên Chromium.
- Không có migration. Đóng PR #4 / quay lại PR #3 `6581a65`; nếu đã được duyệt merge về sau, revert commit riêng PR #4. Không deploy hiện tại.
- Cloudflare Pages canonical deployment `69a93961-f9f8-4b48-9a3f-0215507eac93`, commit `26786f8`, success. Đã kiểm tra read-only, không thay đổi.
- Dừng chờ Reviewer; chưa làm Đợt 5.
