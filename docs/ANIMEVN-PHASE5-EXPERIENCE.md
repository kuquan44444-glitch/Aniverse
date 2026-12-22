# AnimeVN — Đợt 5: trải nghiệm và điều hướng (P2-07–09, P2-11)

## Nền / phạm vi

- Production `feat/animevn-cloudflare` tại `26786f8a2155f8c0fceb55e68055b7994eec4d1a`. PR #1 38e021b, #2 587a0a3, #3 6581a65, #4 `cc227304dd8d687b6b1a31eb1b929c42ded1e603` vẫn mở. PR #5 nối riêng từ PR #4.
- Chỉ thay UX, accessibility, dữ liệu **metadata** từ Tenrai. Không thay nguồn phát/player chính thức, không proxy video hoặc phục hồi nguồn cũ, không đụng D1/auth, dependency, CSS/theme, LICENSE/credit, không merge/deploy.
- Anh Quân xác nhận 23:27 ICT: giữ nguyên tên/thông tin gốc, ẩn link mạng xã hội và pháp lý chưa muốn bật; anh bổ sung sau. Không bịa link/chính sách. Nội dung gốc giữ trong source; social/legal mặc định false trong Footer; không có anchor # hoặc link ẩn còn bấm được trong DOM. Copyright/logo Aniverse và LICENSE giữ nguyên.

## Tái hiện / thay đổi

| Hạng mục | Nền PR #4 | Bản sửa |
|---|---|---|
| Tìm kiếm | 1 request kết quả, không có page hoặc nút tải thêm dù has_next_page=true | page=1..N, bám hasNextPage, giữ snapshot bộ lọc; mỗi lần nhận trang hợp lệ append/dedup ID. Nút Xem thêm hoặc Thử tải thêm; trang trùng toàn bộ vẫn cho qua trang tiếp nếu còn. |
| Lỗi và đổi query | Không có luồng page 2 | giữ kết quả khi 503, retry đúng page; request ID + generation ngăn response query cũ ghi đè query mới |
| Bộ lọc trên mobile | blur input làm mất hint/đổi layout (đã ghi ở P1) | giữ chỗ hint, thao tác chạm lần đầu được; chọn option bằng keyboard; áp dụng/xóa bộ lọc reset page 1 |
| Liên quan/Đề xuất | 2 tiêu đề rỗng; fixture có relation không hiển thị | quan hệ thật từ full Tenrai, đề xuất thật từ recommendations, chỉ hiện section có dữ liệu; loại self, duplicate, manga, entry không hợp lệ/restricted đã biết; tối đa 20 đề xuất |
| Lịch sử chat | history.length 2→4 khi mở một lần, đóng vẫn 4, Back vẫn ở Search | Router thêm đúng 1 entry khi mở; đóng/Back quay entry trước, Forward mở lại; mở/đóng nhiều lần không tích thêm; page key cũ được giữ để bảo toàn dữ liệu và scroll |
| 404 | đường dẫn sai chỉ có Navbar/Footer, không heading | client route * hiển thị 404, nút Về trang chủ |
| Accessibility | fixture Home 8 nút + 6 link không tên; auth thêm 2 nút; 3 link # | các màn Home/Auth đã kiểm: 0 nút/link thiếu tên; 0 href # và 0 link social đã ẩn |

Nguồn dữ liệu nhà cung cấp: [Tenrai relations](https://api.tenrai.org/documentation/endpoints/anime-id-relations) (đã nằm trong /full), [anime recommendations](https://api.tenrai.org/documentation/endpoints/anime-id-recommendations), [search](https://api.tenrai.org/documentation/endpoints/anime). Kiểm trực tiếp bằng request public HTTPS ngày 22/12/2026: /anime/5114/full?sfw-strict= trả HTTP 200 với 4 nhóm relation; /anime/5114/recommendations?sfw-strict= trả HTTP 200 với 161 mục. Chạy chính adapter trên JSON thật thu được 4 ID liên quan (6421, 9135, 7902, 121) và 20 đề xuất giới hạn; không suy diễn có nguồn phát tương ứng. Không query trùng hàng N+1, không truy cập dữ liệu user. Request đề xuất độc lập sau khi detail đã sẵn sàng; lỗi không chặn detail/play.

## Điểm chạm

- `Backend/services/tenrai.js`: validate page 1..20000 trong search; giữ limit=5 cho suggestion; strict SFW cả detail và recommendations; compact metadata cards từ relation/recommendation entry, không tạo video ID. `deploy/pages-worker.js`: forward page vào route search hiện hữu, giữ cache policy. Không tạo Worker proxy hoặc route dữ liệu mới.
- `Frontend/src/redux/apifetch/GetanimeDataSlice.js`: paginated search group, dedup trước/sau append; recommendations group độc lập/clear khi rời detail.
- `Frontend/src/pages/Search.jsx`: snapshot q/source/filters/page, generation, guard in-flight, retry, filter reset, Xem thêm, focus/blur không reflow, label, suggestion click/keyboard. `components/Dropdown.jsx`: button và listbox/option keyboard accessible, giữ styling.
- `Frontend/src/pages/Anime.jsx`: quan hệ từ đúng detail ID; đề xuất tải riêng chỉ cho anime Tenrai có detail, bỏ self/duplicate trùng hàng related; lời gọi fail/empty không làm xuất hiện heading.
- `Frontend/src/App.jsx`, `components/PageWrapper.jsx`: Router modal history marker, giữ underlying route location key/state/action lúc chat mở, giữ scroll khi quay đúng entry; wildcard 404 trong theme hiện có. Không thay đổi history xem phim riêng.
- `components/Homeview.jsx`, `Navbar.jsx`, `Auth.jsx`, `AiChat.jsx`, `EpisodeHistory.jsx`, `MoreInfo.jsx`, `Toast.jsx`, `Footer.jsx`: label cho indicator, logo/home/search, password toggle/close, nút chat/history/carousel/toast; ẩn social/legal theo quyết định owner. Dọn import/biến không dùng tại file đã sửa.
- Test mới/đổi: `Backend/test/tenrai.test.js`, `Backend/test/pages-worker-home.test.js`, `Frontend/test/experience-browser.mjs`, `Frontend/test/route-loading-browser.mjs`. Route-loading xác định request Home bằng chính xác endpoint Home (không đếm recommendations là Home), đã chuyển thao tác filter Enter cũ thành click thật, giữ assertion.

## P1-01 (chỉ rà soát, không thay đổi)

Browser Tenrai trực tiếp vẫn chủ ý như docs/ANIMEVN-DEPLOY.md; không đổi luồng thành Worker proxy/cache snapshot. `GetanimeDataSlice.js` vẫn có consumer `/api/anime/animedata/:id` cho ID không tenrai; route GET hiện kiểm ID và trả 404 không hợp lệ. Các thunk episodes/episodes-server/episodes-stream-links cũ tồn tại ở `Episodes.jsx`; đường route hiện yêu cầu id nên `Episodes` trả giao diện nguồn cũ đã ngừng trước khi mount LegacyEpisodes. GET legacy Worker trả 410, POST cũ đi qua method guard trước nên 503. AniMapper option đã disabled nhưng thunk legacy còn trong mã. Đề xuất PR riêng (sau khi duyệt): chuẩn hóa 410/thông báo ngừng cho POST legacy, loại dead chunk/thunk/test sau kiểm tra consumer; không phục hồi nguồn. Không thay API502 Tenrai Worker ở đợt này.

P2-10 đề xuất riêng tại [ANIMEVN-SECURITY-PROPOSAL.md](ANIMEVN-SECURITY-PROPOSAL.md), **chưa code** auth/cookie/CSP.

## Kiểm thử / số đo

Node 24.24.0, Vite production env `VITE_BACKEND_URL=https://animevn.pages.dev`, Chromium 390/1365px, Playwright fixtures không ghi D1. Baseline probe trên PR #4 đúng commit. Kết quả thực:

| Lệnh | Kết quả |
|---|---|
| `node --test Backend/test/*.test.js` | nền 32/32 đạt, cuối 36/36 đạt (4 test mới: search, relation/recommendation, lỗi/empty, Worker contract) |
| `Frontend: node --test test/chat-session-reducer.test.mjs` | 1/1 đạt |
| `Frontend: VITE_BACKEND_URL=https://animevn.pages.dev npm run build` | PASS trước/sau; entry 669.23 → 665.95 kB raw / 218.25 → 216.80 gzip, giảm 21.36% so mốc 846.86 (vẫn đạt ngưỡng Đợt 4). Search chunk 18.99 → 20.41 kB, legacy 662.01 kB không tăng raw. |
| `Frontend/node_modules/.bin/esbuild deploy/pages-worker.js --bundle --format=esm --platform=browser --outfile=/tmp/p5-release-worker.js` | PASS, SHA256 4c21ea97673fc7c3331a2c88b9ebd7624e56e33ed485db9bd39db89f39457d6d (đổi do page/metadata) |
| `Frontend: npm run lint` | 45 → 29 vấn đề tồn đọng (20 errors, 9 warnings); exit 1. File sửa không còn error lint, còn các warning cũ Homeview/EpisodeHistory/Toast; không dọn file ngoài phạm vi. |
| `npm audit --omit=dev --json` root / Frontend / Backend | root 0 / Frontend 0 (exit 0); legacy Backend 11 (3 critical/6 high/2 moderate, exit 1, giải trình PR #2). Không đổi dependency. |

Vite preview và `node test/<script>-browser.mjs`:

| Script | Nhóm đạt |
|---|---:|
| experience (mới, cuối) | 9 |
| route-loading (click filter thật + classifier Home) | 14 |
| performance-lazy | 4 |
| dependency-axios | 1 |
| dependency-carousel | 2 |
| official-player-status | 9 |
| official-episodes | 2 |
| scroll-regression | 7 |
| tenrai | 2 |
| account-avatar | 2 |
| **Tổng hiện hành (không tính lặp)** | **52** |

Đã chạy toàn suite trên bản đầu Đợt 5; test mới phát hiện chat thay đổi route key và scroll/chiều cao trong lúc chuyển động. Sửa giữ route key/state/action, test lại với layout đã settle, xác nhận giữ cả input, result cards và scroll (9/9). Chạy lại performance-lazy, Axios trên bản sửa history (PASS), sau dọn lint/guard manga chạy lại experience 9/9, Axios 1/1 và hai nhóm history trên build cuối (PASS). Các kiểm tra khác trên build đầu đã đạt. AniMapper lịch sử vẫn FAIL dòng 25 actual tenrai != legacy giống nền, không sửa/xóa. Không cộng các lần chạy lặp thành nhóm mới.

## Chưa kiểm / rollback

- Chưa nghiệm thu iPhone/Safari thật, video thực, CWV ngoài fixture, screen reader thật hoặc HTTP 404 status tại edge (404 là route SPA, không sửa Worker HTTP status).
- PC có thể autoplay, mobile có thể chặn phát có tiếng do user activation/iframe mới. Đã trao đổi với anh Quân; không thay player trong đợt này. [WebKit](https://webkit.org/blog/6784/new-video-policies-for-ios/) và [YouTube onAutoplayBlocked](https://developers.google.com/youtube/iframe_api_reference#onAutoplayBlocked). Đề xuất hậu kiểm giữ iframe khi đổi tập bằng API chính thức, cần duyệt riêng; không bypass hoặc bảo đảm autoplay có âm thanh trên iPhone.
- Social/legal chờ owner bổ sung về sau theo yêu cầu đã xác nhận. Không tự bật. P2-10 chỉ tài liệu riêng.
- Đóng PR #5, quay về PR #4 `cc22730` hoặc revert commit riêng nếu sau này duyệt merge; không có migration. Đã xác minh canonical Cloudflare deployment `69a93961-f9f8-4b48-9a3f-0215507eac93`, success, mã nguồn `26786f8`. Cả năm PR vẫn tách biệt, chờ review, không deploy.
