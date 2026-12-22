# Đợt 1 · Tải đúng theo route, hiển thị từng hàng
Ngày 22/12/2026. Baseline remote `feat/animevn-cloudflare@26786f8a2155f8c0fceb55e68055b7994eec4d1a` (tree `90b7e3e78eab668d0099640a50c59ed191a802f6`). Nhánh PR: `fix/animevn-phase1-route-loading`. Không sửa main, nhánh AniMapper cũ, D1, cơ chế đăng nhập, secret, license, nguồn phát hoặc cấu hình production. PR chờ duyệt; không merge/deploy.

## 1. Baseline và phát hiện
Đã xác minh SHA remote trước khi sửa. Chạy các lệnh dưới đây trên bản build đúng cây mã nền:
- `node --test Backend/test/*.test.js`: 26/26 pass.
- `npm run build` trong Frontend với VITE_BACKEND_URL=https://animevn.pages.dev: exit 0.
- Bốn script browser fixture (Vite preview, Playwright Chromium 390/1365): official-episodes 2, scroll-regression 7, tenrai 2, account-avatar 2; tất cả exit 0 (13 nhóm).
- `npm run lint`: exit 1, 54 errors / 16 warnings (70). Lỗi đã tồn tại.
- `npm audit --omit=dev --json`: exit 1, 9 cảnh báo (3 critical, 2 high, 4 moderate). Không thay dependency trong Đợt 1.

Probe trước/sau dùng cùng fixture, trang cold, chờ 4.1s; kiểm tra network request thực của bản build local (không phải thời gian tải production):
| Hành vi | Trước | Sau |
|---|---|---|
| /episodes/tenrai-62435 | 10 request Home + 1 detail | 0 request Home + 1 detail |
| /episodes/tenrai-23 không có tập | 10 request Home; tải Episodes chunk 662.01 kB; 0 API legacy | 0 Home; 0 Episodes chunk; 0 API legacy; 1 metadata lấy thông tin nguồn chính thức nếu có |
| / khi giữ các response phụ | Hero/hàng official chưa xuất hiện sau 4.1s | Hero 1, hàng official 1 đã xuất hiện khi các response phụ vẫn đang giữ |
| Back Home trong TTL | Không tải mới trong SPA nếu dữ liệu còn sẵn; regression vị trí cũ đã đạt | Không thêm request Home; vị trí khôi phục ≤8px ở 390/1365 fixture |
| Sau TTL 5 phút | Không có TTL riêng cho Redux Home | Quay lại Home sau TTL thu hồi đủ 10 request mới ở fixture |
| Menu thể loại từ route xem | Phụ thuộc toàn bộ Home | 1 request thể loại theo yêu cầu, không gọi 9 list còn lại |
| Bộ lọc tìm kiếm từ route cold | Phụ thuộc Home | 1 request thể loại, không gọi 9 list còn lại |

Điều chỉnh kết luận audit: baseline Episodes.jsx đã có early return đối với ID tồn tại nên API 410 không được gọi trong probe, nhưng chunk vẫn tải và route toàn bộ Home. Không tuyên bố tái hiện request 410 khi số đo là 0.

## 2. Diff theo file
- `Backend/services/tenrai.js`: ưu tiên queue theo slot, detail cao hơn Home đang chờ; duy trì khoảng 350ms và ngân sách 100 request/phút, backoff 429, cache/inflight. Hero và official lên trước; callback onProgress từng section cho frontend; kết quả cuối/home Worker giữ nguyên envelope và nguyên tắc partial. `genreNames()` dùng cache chung, không thay upstream.
- `Frontend/src/App.jsx`: chỉ dispatch Home khi route '/', phân luồng official registry, Tenrai chưa có nguồn và legacy không thuộc Tenrai.
- `Frontend/src/redux/apifetch/GetanimeDataSlice.js`: TTL Home đầy đủ 5 phút, partial 30 giây; tránh dispatch trùng, giữ layout cũ trong lúc refresh, requestId guard cho progress; fetch thể loại độc lập cache 5 phút. Chỉ dọn lint ở file đã sửa.
- `Frontend/src/pages/Home.jsx`, `components/Homeview.jsx`: render hero sớm và các hàng khi có dữ liệu; giữ giao diện/animation gốc, snapshot nội dung Home trong lúc exit để không thêm hàng đang chuyển route. Các hàng vẫn đi đúng thứ tự gốc khi hoàn tất.
- `Frontend/src/components/PageWrapper.jsx`: giữ logic POP, ngừng cập nhật lưu scroll khi trang đang exit; không đổi animation.
- `Frontend/src/components/Navbar.jsx`, `SearchFilter.jsx`: tải riêng genres khi mở dropdown/filter, dùng cache chung, trạng thái tải/thử lại. Khi chọn phần Home chưa xuất hiện, đợi mục đó thay vì bỏ qua. Giữ class/kiểu giao diện hiện hữu.
- `Frontend/src/components/UnavailableEpisodes.jsx`: trạng thái không nguồn nhẹ cho Tenrai không có registry; link về detail, nếu metadata có URL dịch vụ chính thức đã qua HTTPS allowlist thì hiển thị link tự chọn, ghi rõ phụ thuộc khu vực/quyền; không phát video, không proxy, không tự chuyển trang. Episodes legacy còn nguyên cho route ngoài Tenrai chưa sửa.
- `Backend/test/tenrai.test.js`, `Backend/test/pages-worker-home.test.js`: kiểm thử publish sớm, xếp hàng ưu tiên/350ms, genre cache và Worker envelope/partial no-store.
- `Frontend/test/route-loading-browser.mjs`: coverage mới theo route; `scroll-regression-browser.mjs` đợi đủ 8 carousel trước khi đo so với baseline, vẫn giữ mọi assert hành vi.

## 3. Kết quả build/kiểm tra sau
| Kiểm tra | Baseline | Sau Đợt 1 |
|---|---|---|
| Backend test | 26/26 | 30/30 (4 test mới); 0 fail/skip |
| Vite build | pass | pass |
| Entry JS raw | 846.86 kB | 850.88 kB |
| Entry gzip (Vite) | 261.53 kB | 262.96 kB |
| Legacy Episodes raw | 662.01 kB | 662.01 kB, không tải trên route Tenrai không nguồn |
| Official player raw | 10.87 kB | 10.87 kB |
| Worker bundle esbuild | Không đổi contract | Build pass, fixture GET Home/Detail qua Worker pass |
| npm run lint | 54 errors + 16 warnings | 44 errors + 16 warnings (60), exit 1; không dọn file ngoài phạm vi |
| npm audit --omit=dev | 9 (3 critical, 2 high, 4 moderate) | 9 (3 critical, 2 high, 4 moderate), exit 1 |

Entry tăng khoảng 4.02 kB raw vì route và logic dữ liệu mới; không phải tối ưu bundle Đợt 4. Lợi ích chính là tránh 10 network request và tránh 662.01 kB lazy chunk trên route không nguồn. Không suy ra tốc độ người dùng từ byte build. Các cảnh báo dependency còn lại: critical axios, form-data, swiper; high react-router, react-router-dom; moderate follow-redirects, mdast-util-to-hast, react-markdown, remark-rehype. Chỉ xử lý ở Đợt 2 sau duyệt; không audit fix --force.

### Browser fixture (Vite preview)
- 4 suite hồi quy cũ: official episodes 2, scroll 7, Tenrai 2, avatar 2; tất cả exit 0 (13 nhóm đạt).
- Bài test route-loading mới: 390 và 1365, 6 nhóm mỗi chiều rộng (12 nhóm đạt, exit 0), kiểm tra route phát/menu genres, route không nguồn, bộ lọc, progressive, Back/TTL và chuyển route sớm. Tổng 25 nhóm browser đạt.
- Phát hiện trong lúc thử: khi hàng Home mới mount trong exit, AnimatePresence mắc kẹt ở Home dù URL đã sang watch; tái hiện bằng history → watch và click hero khi còn tải. Snapshot khi exit sửa lỗi này; giữ animation. History resume và test chuyển route sớm ở 390/1365 đã đạt trước PR.
- Phát hiện ngoài phạm vi: mobile Chromium 390, Search autofocus khiến tap đầu vào nút Bộ lọc rơi vào container lúc blur dịch vị trí. Tái hiện bằng build baseline archive đúng tree, và bản sửa cũng vậy; keyboard Enter mở modal đúng. Test dữ liệu genre sử dụng Enter và kiểm tra option thật, không tuyên bố đã sửa tap. Đề nghị xử lý ở Đợt 5 cùng UX.
- Các fixture mô phỏng API và YouTube iframe, không đo lượng media phát thật. Chưa kiểm iPhone Safari thật, Windows Chrome thật, Core Web Vitals hay video chạy liên tục. Không deploy để test production.

## 4. P1-01 hạ ưu tiên (chỉ đọc, chưa sửa)
`rg` source hiện chỉ tìm các lệnh axios metadata legacy ở GetanimeDataSlice: `animedata/${id}` khi ID không bắt đầu bằng tenrai-, `animapper/suggest`, `animapper/search` khi source là animapper (option bị vô hiệu), các endpoint legacy episodes/server/stream trong thunk cũ. Tenrai Home/category/genre/producer/search/detail gọi browser trực tiếp. Legacy route không thuộc Tenrai giữ trạng thái ngừng, App chặn Tenrai chưa có nguồn khỏi chunk cũ. Không thay Worker sang upstream proxy, không xây snapshot Worker. Đề xuất lượt riêng: xác minh dữ liệu lịch sử ID cũ, trả 410 ngừng rõ hoặc bỏ call không còn consumer; không thay đường hợp lệ trong Đợt 1.

## 5. Nghiệm thu và rollback
- PR chỉ nhắm vào `feat/animevn-cloudflare`. Không merge hoặc tạo Pages deployment; production không đổi.
- Nếu reviewer không đồng ý: đóng PR / bỏ nhánh riêng; không cần rollback production. Nếu sau này merge thành công và deploy có lỗi: revert riêng commit PR (không reset history), production rollback về deployment `69a93961-f9f8-4b48-9a3f-0215507eac93` khi chủ duyệt.
- Giữ nguyên nguồn chính thức, D1, auth, CSS/theme, LICENSE và credit. Không triển khai Đợt 2–5 hoặc P2-10 khi chưa duyệt.
