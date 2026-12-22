# AnimeVN — Fix đổi tập trên iPhone (PR riêng sau Đợt 5)

## Phạm vi / nền

- Nền PR #5 `fix/animevn-phase5-experience`, commit `4916372387aa12e2ea350aeabb861cf8e5b17e23`. PR #1–5 vẫn mở, không merge/deploy. Sửa đúng `Frontend/src/components/OfficialEpisodePlayer.jsx` và bổ sung test. Không thay nguồn, registry, API backend, D1/auth, dependency, LICENSE, màu/giao diện/animation hoặc cơ chế phát video gốc.
- Người dùng báo PC đổi tập tự phát, iPhone phải bấm native Play lại. Nguyên nhân từ mã: trước đó `key=videoId:attempt` và effect phụ thuộc videoId tạo iframe mới sau khi Router đổi query, vì vậy không gọi API chuyển video trong thao tác chọn tập. Chính sách autoplay cross-origin có thể không còn nhận user gesture trên mobile. Đây là tái hiện logic, không khẳng định mọi lỗi autoplay iPhone đều cùng nguyên nhân.
- [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference#Queueing_Functions) chính thức: loadVideoById để tải/phát video, getVideoUrl/getPlayerState để xác định video/trạng thái, onAutoplayBlocked khi trình duyệt ngăn tự phát. [WebKit media policies](https://webkit.org/blog/6784/new-video-policies-for-ios/): tự phát có tiếng phụ thuộc thao tác người dùng; không dùng mute để lách.

## Diff tối thiểu

- Frame mount một lần, điều khiển thông qua ref scope component. Khi bấm Tập trước/Tập tiếp, chọn select hoặc thẻ tập đã xác minh, gọi `player.loadVideoById({videoId,startSeconds:0})` **đồng bộ trong handler**, trước cập nhật URL và cuộn. Không gán src mới hoặc hủy iframe khi thành công. PC dùng cùng cơ chế; không nhận diện user-agent để đổi thông số.
- Chỉ dùng loadVideoById nếu đã onReady và có getVideoUrl/getPlayerState. Nếu chưa sẵn sàng, API thiếu hoặc ném lỗi thì đổi URL đúng ID, mount iframe chuẩn như trước. Retry chủ động mount lại cùng ID. Deep link/reload/route bên ngoài vẫn dùng embed chuẩn với autoplay=1, playsinline=1. Không tự chuyển nguồn hoặc proxy.
- Ghi nhận status/trạng thái phù hợp với ID thực do API báo; bỏ sự kiện từ video cũ. Với iframe dùng lại, yêu cầu getPlayerState khớp event, history chỉ sau PLAYING đúng video hiện tại, giữ dedup user+video. Timeout 20s không suy diễn video bị gỡ. onAutoplayBlocked tiếp tục nhắc bấm Play native; không mask/overlay, không ép tắt tiếng, không giả lập click.
- Router replace query, không tạo entry thừa, giữ vị trí cuộn như trước. Tập thiếu nguồn/ID lạ vẫn không phát. Số lượng/nội dung tập không đổi.

## Bằng chứng / kiểm thử

Baseline trên build chính xác PR #5, Chromium 390 và 1365:
- 1 lần bấm Tập tiếp: 2 player instances, iframe không còn là node ban đầu, 0 gọi loadVideoById (mock có hỗ trợ API). Sau: 1 player/iframe, 1 gọi loadVideoById, `navigator.userActivation.isActive=true` ở chính handler tap/click. Không đo thời điểm phát video thật.

Test mới `Frontend/test/official-episode-switch-browser.mjs`:
1. 390 touch và 1365 click: đúng iframe, API gọi đồng bộ, URL/tiêu đề chuẩn, bỏ event cũ/buffering giả PLAYING, history đúng tập.
2. Cả hai kích thước: select, native autoplay-blocked recovery (event fixture), chọn nhanh/từ lưới, dedup history.
3. Cả hai kích thước: loadVideoById ném lỗi → fallback iframe đúng ID; nút retry reload cùng ID.
4. Mobile API chưa ready → fallback không gọi loadVideoById.

Kết quả build cuối: Chromium 7 nhóm PASS, WebKit 27.2 headless Linux (Playwright iPhone 13 descriptor ở 390, desktop 1365) 7 nhóm PASS. Cả hai engine báo userActivation=true trong touch/click. WebKit đã tải; trình kiểm tra dependency mặc định báo thiếu GTK/Graphene, nhưng WPE headless thực tế chạy được khi bỏ kiểm tra dependency tự động của Playwright; không cài package hệ thống. Đây **không** phải iOS Safari thật; iframe/API trạng thái được giả lập, không chứng minh native YouTube/CDN phát có tiếng trên iPhone.

Hồi quy Chromium trên build đầu của bản sửa (trước thêm guard đối chiếu getPlayerState cho mọi event của iframe reused; guard được kiểm tra trên build cuối mới ở cả hai engine, không ảnh hưởng nhánh fallback của fixture cũ):

| Test | Nhóm đạt |
|---|---:|
| official-player-status | 9 |
| official-episodes | 2 |
| scroll-regression | 7 |
| route-loading | 14 |
| Tổng hồi quy | 32 |

- `node --test Backend/test/*.test.js`: nền và bản sửa 36/36 PASS.
- `Frontend: VITE_BACKEND_URL=https://animevn.pages.dev npm run build`: PASS, entry 665.95 kB / 216.80 gzip giữ nguyên, OfficialEpisodePlayer 12.30/4.83 → 14.11/5.44 kB. Không đổi chunk legacy.
- Worker esbuild PASS SHA256 `4c21ea97673fc7c3331a2c88b9ebd7624e56e33ed485db9bd39db89f39457d6d`, đúng PR #5. Lint toàn dự án 29 vấn đề cũ, exit 1; ESLint riêng player/test mới exit 0. Frontend npm audit --omit=dev 0 cảnh báo, không đổi dependency. Các nhóm ngoài phạm vi player/route không chạy lại ở PR này; AniMapper lịch sử không sửa/xóa (fail đã ghi PR #1–5).
- Nghiệm thu thật còn mở: iPhone Safari/WebView có thể vẫn chặn autoplay có tiếng, đặc biệt lần đầu mở iframe hoặc API chưa sẵn sàng. Sau khi duyệt deploy, thử 1→2→3, select, Back, native Play trên iPhone, đổi nhanh, khóa màn hình/khôi phục, PC; kiểm actual media clock và tiếng thật chứ không chỉ UI status.

## Rollback

Đóng PR riêng hoặc revert commit nếu sau này merge, quay lại PR #5; không migration. Kiểm Cloudflare canonical deployment `69a93961-f9f8-4b48-9a3f-0215507eac93`, commit `26786f8` success, chưa thay production. Dừng chờ duyệt.
