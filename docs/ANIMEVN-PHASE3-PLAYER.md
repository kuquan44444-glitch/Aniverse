# AnimeVN — Đợt 3: thông tin phim và trạng thái trình phát

## Phạm vi / nền

- Production Git branch `feat/animevn-cloudflare` tại `26786f8a2155f8c0fceb55e68055b7994eec4d1a`.
- PR #1 `fix/animevn-phase1-route-loading` tại `38e021b3f9d0c1b7ba36861c26b4e5c91ffa8b98`, PR #2 `fix/animevn-phase2-dependencies` tại `587a0a36061645459a0809be8257429a7f3db2c8`: cả hai đang mở; PR #3 nối riêng từ PR #2, không merge, không deploy.
- Chỉ P1-03 và P1-04. Không sửa registry, nguồn phát, Worker, D1, xác thực, dependency, LICENSE, CSS/theme, component player cũ. Không proxy hoặc trích xuất video. Điều khiển native và attribution YouTube giữ nguyên; chỉ thêm trạng thái và nút retry ở bên ngoài iframe.

## Tái hiện trước / sau

Chạy Chromium trên Vite preview, fixture độc lập với API ngoài; baseline `587a0a3` dùng metadata Tenrai giả lập có tên khác và 99 tập trong khi registry Rearguard 12 tập.

| Kiểm tra | Trước | Sau |
|---|---|---|
| Tiêu đề detail | Different metadata title (giả lập) | Hậu Phương Mạnh Nhất Thế Giới |
| Số tập detail/player của fixture Rearguard | 99 / 99 thẻ, 87 thẻ sai bị vô hiệu | 12/12, 12 thẻ nguồn chính thức |
| World | Tên metadata có thể khác, tổng theo max(metadata, registry) | CẢ THẾ GIỚI ĐANG NHẢY MÚA, 13/13 |
| FMA | Tổng metadata và registry có thể lệch; phụ đề/lồng tiếng chưa rõ | Cang Giả Kim Thuật Sư: Tình Anh Em 2009, 3/64, 61 thẻ thiếu, phụ đề chính thức 3, lồng tiếng chính thức 0 |
| JS API với khách chưa đăng nhập | không tải, không có status | sự kiện trạng thái được đăng ký |
| Detail → watch, catalog mới (fixture 2/64) | detail dùng seed tĩnh, player mới gọi API | cùng snapshot 2/64, 1 request catalog trong 60 giây |
| Catalog lỗi HTTP / dữ liệu sai | âm thầm tắt loading | giữ snapshot đã có, ghi rõ lỗi & retry; kết quả hợp lệ [] thay thế snapshot |

Baseline test mới thất bại đúng assertion tên phim tại dòng 47 (bản test lúc tái hiện); probe riêng đo 99/87 và YT API false/0 status. Số 99 là **fixture chủ động gây xung đột**, không phải số tập của phim thật.

## Điểm chạm

- `Frontend/src/hooks/useOfficialCatalog.js` mới: dùng chung registry và endpoint existing `/api/anime/official-episodes/:id?catalog=playlist-v2`; bộ nhớ 60 giây, gộp request đang chạy; timeout 12 giây. Chỉ 3 ID registry; response được kiểm tra số tập, video ID, trùng lặp; title canonical hóa từ registry. Giữ prior catalog khi lỗi, kể cả [] hợp lệ ở snapshot trước. Không biến lỗi thành empty; retry yêu cầu lại endpoint (không ép bỏ qua cache Worker).
- `Frontend/src/pages/Anime.jsx`, `components/Season.jsx`: tên registry, tổng và số tập khả dụng trong layout cũ PC/mobile; số phụ đề/lồng tiếng chỉ đếm nguồn chính thức trong registry. Tựa và dữ liệu anime không có registry giữ nguyên. Retry khi lỗi catalog.
- `Frontend/src/components/OfficialEpisodePlayer.jsx`: slot count theo registry thay vì lấy max Tenrai; title canonical chung; đăng ký API với cả khách và người đăng nhập, giữ iframe native ngay cả khi API trạng thái lỗi; bỏ qua sự kiện từ frame cũ sau retry/chuyển tập/thoát route. History chỉ khi đã nhận PLAYING, một lần mỗi video/account; login giữa lúc PLAYING vẫn lưu. Không tự nhảy ra YouTube.
- `Frontend/test/official-player-status-browser.mjs` mới; `route-loading-browser.mjs`, `official-episodes-browser.mjs` chỉ bổ sung fixture JS API cho khách, không giảm assertion.

## Trạng thái

Theo [YouTube IFrame API chính thức](https://developers.google.com/youtube/iframe_api_reference):
- Đang tải, ready, playing, buffering, paused, ended; onAutoplayBlocked nhắc người dùng nhấn nút native, không ghi là lỗi phim, không bypass chính sách trình duyệt.
- 100: không tìm thấy, có thể đã gỡ/riêng tư; 101/150: không cho phát nhúng; 153: không xác minh định danh; 2: thông tin không hợp lệ; 5/khác: lỗi trình phát, thử lại.
- Script lỗi/chưa có sẵn (15s), không nhận ready/trạng thái xác định (20s): chưa kết nối được trạng thái, không suy diễn phim đã bị gỡ. Retry tạo lại iframe **cùng ID**, không proxy/đổi provider. Ready muộn có thể hồi phục.
- Tập chưa có trong danh sách hợp lệ: không mount iframe, nút disabled. Nếu API lỗi và chưa xác nhận được tập: hiển thị lỗi cập nhật, không nói chắc là không có video.
- Source list vẫn là seed đã kiểm nguồn ngày 22/12 khi không có API key; fixture không chứng minh video hiện còn phát hay đầy đủ quyền khu vực. Trường `automatic:false` vẫn không phân biệt key chưa cấu hình với upstream fallback (contract Worker cũ), không tự suy diễn. Retry catalog có thể gặp cache Worker hiện hành.

## Kiểm thử & kết quả
Môi trường Node 24.24.0, Chromium headless 390/1365, mock HTTP bằng Playwright. Không ghi D1, không dùng tài khoản/thông tin thật. Đã chạy:

| Lệnh (từ root trừ khi ghi rõ Frontend) | Kết quả |
|---|---|
| `node --test Backend/test/*.test.js` | nền 32/32 PASS, bản sửa 32/32 PASS |
| `Frontend: VITE_BACKEND_URL=https://animevn.pages.dev npm run build` | PASS nền và bản cuối |
| `Frontend/node_modules/.bin/esbuild deploy/pages-worker.js --bundle --format=esm --platform=browser --outfile=/tmp/p3-worker.js` | PASS, 47.5 kB; SHA256 `8189586b9080221e05b31c05b15e39588b87b5430c5cd925acaa27fdd50987b1` giống PR #2 |
| `Frontend: npm run lint` | nền PR #2 44 errors + 16 warnings, sau 39 errors + 13 warnings. Exit 1 lỗi tồn đọng ngoài phạm vi. ESLint riêng 7 file JS/JSX/MJS đổi exit 0 |
| `npm audit --omit=dev --json` (root, Frontend, Backend) | root 0, Frontend 0 (exit 0), legacy Backend 11 (3 critical, 6 high, 2 moderate; exit 1), không đổi từ PR #2. Xem giải trình ở docs/ANIMEVN-PHASE2-DEPENDENCIES.md |

Build đo cùng cấu hình Vite production (kB thập phân):

| Chunk | PR #2 | PR #3 |
|---|---:|---:|
| Entry index raw / gzip | 883.25 / 274.26 | 885.61 / 275.18 |
| OfficialEpisodePlayer raw / gzip | 10.87 / 4.29 | 12.26 / 4.80 |
| Legacy Episodes raw / gzip | 662.01 / 202.57 | 662.01 / 202.57 |

Tăng entry +2.36 kB raw và +0.92 gzip; giảm entry 20% thuộc Đợt 4, không xử lý tại đây.

Chạy `npm run preview -- --host 127.0.0.1 --port <port>` rồi từng `node test/<tên>-browser.mjs` trong Frontend:

| Script | Nhóm đạt |
|---|---:|
| official-player-status (mới, build cuối) | 9 |
| official-episodes (build cuối) | 2 |
| scroll-regression | 7 (chạy lại 2 nhóm history trên build cuối) |
| tenrai | 2 |
| account-avatar | 2 |
| route-loading (build cuối) | 14 |
| dependency-carousel | 2 |
| dependency-axios | 1 |
| **Tổng nhóm hiện hành (không tính chạy lại)** | **39** |

Các test khác chạy trên build đầu của Đợt 3; bản cuối chỉ bổ sung xử lý timeout trạng thái -1 và lưu history khi login giữa PLAYING, đã chạy lại player, history và route-loading trên build cuối. Ban đầu route-loading FAIL do fixture trả HTML cho /iframe_api (khách trước đây không gọi); cập nhật fixture JS và chạy lại đủ 14 nhóm, không xóa/assertion nào. Test kiểm tra 0 request Home khi vào watch, 0 legacy chunk và API 410, giữ Back/TTL, các trường hợp lỗi nguồn partial. Test mới còn kiểm tra response 503 và malformed giữ seed, [] hợp lệ bỏ seed, late event frame cũ, retry cùng video, timeout không giả định bị gỡ, login khi đang phát (mock) và không gửi history trùng. `animapper-browser.mjs` vẫn FAIL dòng 25 `tenrai !== legacy` giống baseline và PR #1–2; không sửa, xóa hoặc bỏ qua test, đề xuất review lại contract đã ngừng nguồn theo tài liệu PR #1.

## Chưa kiểm / rollback

- Chưa kiểm iPhone Safari thật, thực phát video/media clock, điều kiện quốc gia/nhà phát hành/giới hạn autoplay thực tế, hoặc catalog mới bằng API key thật. Fixture không chứng minh 28 video hiện xem được ở mọi nơi.
- Không có thay đổi dữ liệu hoặc migration. Chỉ đóng PR #3 / quay về PR #2 head 587a0a3 nếu cần, không ảnh hưởng PR #1–2. Nếu sau này được duyệt merge, revert commit riêng PR #3; chưa thực hiện deploy.
- Kiểm trực tiếp Cloudflare Pages canonical: deployment 69a93961-f9f8-4b48-9a3f-0215507eac93, commit 26786f8, success. Không thay đổi tài nguyên Cloudflare.
- Dừng chờ Reviewer; chưa thực hiện Đợt 4/5.
