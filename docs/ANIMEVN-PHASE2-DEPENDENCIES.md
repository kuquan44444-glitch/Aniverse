# Đợt 2 — nâng thư viện bảo mật (22/12/2026)
Repo Aniverse. Reviewer chọn giữ PR #1 mở, dùng code đã kiểm thử `38e021b3f9d0c1b7ba36861c26b4e5c91ffa8b98` làm nền PR #2 riêng, target `fix/animevn-phase1-route-loading`. Nhánh nền production `feat/animevn-cloudflare@26786f8` giữ nguyên. Không merge, không deploy, chưa làm Đợt 3. Không thay giao diện/logic auth, D1, nguồn, Worker, LICENSE hoặc credit.

## 1. Chọn phiên bản
Đối chiếu npm registry, lockfile, npm audit, release notes gốc.
| Gói | Nền | Sau | Ghi chú |
|---|---|---|---|
| swiper | 11.2.10 | 14.5.0 | bảo mật + fix loop/touch/autoplay |
| axios (Frontend và Backend legacy) | 1.10.0 | 1.22.0 | giữ major 1, vá các advisory hiện hành |
| react-router-dom / react-router | 7.6.2 | 7.18.8 | giữ major 7 |
| follow-redirects | 1.15.9 | 1.16.3 | qua Axios |
| form-data Frontend / Backend | 4.0.3 / 4.0.4 | 4.0.7 | qua Axios |
| mdast-util-to-hast | 13.2.0 | 13.2.2 | qua react-markdown/remark-rehype, không nâng major |
Các phiên bản trực tiếp pin exact; npm lockfile tái lập bằng npm ci. Không dùng audit fix --force, không update toàn bộ package. Thay đổi gián tiếp kèm theo do resolver: cookie 1.1.1, es-object-atoms 1.1.2, hasown 2.0.4, set-cookie-parser 2.7.3, agent-base 6.0.2, https-proxy-agent 5.0.1; bỏ proxy-from-env. Không đổi package gốc hay React.
- Swiper: **không dừng tại 12.1.2**. Advisory [GHSA-hmx5-qpq5-p643](https://github.com/nolimits4web/swiper/security/advisories/GHSA-hmx5-qpq5-p643) ghi bản vá ban đầu. Maintainer [issue #8189](https://github.com/nolimits4web/swiper/issues/8189) xác nhận biến thể chưa được vá ở dòng 12; bản sửa tiếp có từ 14.2.0 ([changelog](https://swiperjs.com/changelog)). Chọn 14.5.0, bản ổn định hiện hành, và đọc code đóng gói thấy kiểm tra key bằng vòng lặp trực tiếp (không chạy payload khai thác).
- [Hướng dẫn v12](https://swiperjs.com/blog/swiper-v12): CSS chuẩn thay Less/SCSS, biểu tượng điều hướng SVG, virtual auto-size thay đổi. App dùng `swiper/css` + navigation, không SCSS, không virtual, không dùng icon font Swiper. [Hướng dẫn v14](https://swiperjs.com/blog/swiper-v14): API/module imports giữ tương thích, nâng yêu cầu browser Chrome/Edge/Firefox 110+, Safari/iOS 16.4+, Node >=20.19. Browser cũ hơn chưa được hỗ trợ chính thức. Đây là tradeoff cần Reviewer biết trước merge; không khẳng định iPhone thật đã kiểm.
- [Axios upgrade guide](https://github.com/axios/axios/blob/v1.x/docs/pages/getting-started/upgrade-guide.md), [React Router changelog](https://github.com/remix-run/react-router/blob/v7/CHANGELOG.md#v7188). App dùng URL API xác định, BrowserRouter SPA; không kích hoạt SSR, Node streaming hoặc proxy. Pin dependency, không sửa đường auth/API.
- Worker `deploy/pages-worker.js` không dùng Express/Mongo/Axios legacy; build Worker SHA256 giữ nguyên `8189586b9080221e05b31c05b15e39588b87b5430c5cd925acaa27fdd50987b1` so với PR #1. Không chạy lại server legacy hay nguồn phát cũ.

## 2. Audit tách phạm vi
Lệnh: `npm audit --omit=dev --json --cache <cache>` ở từng manifest, không trộn số.
| Workspace | Trước | Sau |
|---|---|---|
| Frontend (production web) | 9: 3 critical, 2 high, 4 moderate | **0, exit 0** |
| package root | 0 (đo đọc-only) | 0, không sửa |
| Backend Express/Mongo cũ | 14: 3 critical, 8 high, 3 moderate | 11: 3 critical, 6 high, 2 moderate (exit 1) |
Backend chỉ nâng Axios và bắc cầu theo yêu cầu (lockfile, không khởi động server). Các mục còn lại thuộc runtime legacy không được deploy trên Cloudflare Pages/Workers; không mở lại runtime đó, không thay Mongo/D1/auth. Nếu quyết định giữ legacy server để chạy độc lập, cần PR bảo mật riêng và kiểm thử thực tế trước khi bật. Không coi đây là audit sạch cả repo.
| Gói tồn tại trong Backend legacy | Mức | Rủi ro theo npm audit / phạm vi |
|---|---|---|
| mongodb | Critical | Tiết lộ token/response hoặc chuyển hướng DB; không dùng trong Worker D1. |
| mongoose | Critical | NoSQL injection, prototype pollution, projection bypass; không dùng trong Worker D1. |
| proxy-addr | Critical | Giả mạo IP khi tin subnet proxy; Express cũ, không dùng trong Worker. |
| body-parser | High | DoS khi parse request body; Express cũ. |
| path-to-regexp | High | ReDoS xử lý route; Express cũ. |
| jws | High | Xác minh HMAC signature không đúng ở thư viện JWT cũ; không đổi auth lượt này. |
| brace-expansion | High | Cạn CPU/RAM khi mở rộng pattern; chuỗi phụ thuộc legacy. |
| minimatch | High | ReDoS glob pattern; chuỗi phụ thuộc legacy. |
| picomatch | High | Glob matching sai hoặc ReDoS; chuỗi phụ thuộc legacy. |
| qs | Moderate | DoS khi parse/serialize query; chuỗi phụ thuộc legacy. |
| semver | Moderate | ReDoS khi parse version range; chuỗi phụ thuộc legacy. |

## 3. Kiểm thử và rollback
- npm ci Frontend: exit 0; npm audit Frontend exit 0; lockfile Backend cập nhật bằng npm install --package-lock-only --ignore-scripts, audit tách biệt. Không chạy script legacy.
- `node --test Backend/test/*.test.js`: 32/32; Worker esbuild thành công, hash giữ nguyên.
- `npm run lint`: 44 errors + 16 warnings, exit 1, không tăng, không dọn ngoài phạm vi.
- Vite build môi trường production: 852.18 → 883.25 kB entry raw, 263.40 → 274.26 gzip. Tăng 31.07 kB raw; tối ưu chunk để Đợt 4, không trộn. Legacy Episodes 662.01 kB, official player 10.87 kB giữ nguyên kích thước. Không deploy hay gửi traffic thật từ fixture.
- `animapper-browser.mjs` giữ nguyên, exit 1 đúng dòng 25 (actual tenrai, expected legacy) đã ghi ở PR #1; không khôi phục/xóa test.
- Test mới `dependency-carousel-browser.mjs`, `dependency-axios-browser.mjs`: kiểm tra trên nền PR #1 và sau nâng cấp. Kết quả browser ghi ở mục tiếp theo.
- Rollback trước merge: đóng PR #2 / bỏ nhánh riêng, PR #1 tiếp tục độc lập. Nếu sau này Reviewer duyệt merge, revert commit dependency (4 manifest/lockfile và 2 test/docs), không reset history. Không có migration hoặc thao tác dữ liệu.

## 4. Kiểm thử browser và phát hiện hồi quy
Playwright Chromium, Vite preview local, fixture 390×850 (touch) / 1365×850 (desktop), không nguồn live.
- 4 script đang dùng: official-episodes (2), scroll-regression (7), tenrai (2), account-avatar (2): exit 0 từng script.
- route-loading: lần đầu timeout ở dòng 108 (Back sau TTL, chưa thấy #popular). Chạy kiểm tra bổ sung với đúng assertions và chỉ thêm log khi timeout: 14/14 nhóm, exit 0; không sửa logic ứng dụng hoặc giảm assertion. Chạy lại script nguyên bản: 14/14 nhóm, exit 0, không sửa file test. Tổng 27 nhóm browser hồi quy hiện hành đạt; cộng 2 nhóm carousel và 1 nhóm Axios mới = 30 nhóm đạt. Test AniMapper lịch sử vẫn fail riêng. Không kết luận đã loại hết khả năng lỗi timing.
- Carousel mới trên cả 2 bản: 8/8 hàng mỗi chiều rộng, slideNext/slidePrev trực tiếp trên instance trong DOM, slide width 140px mobile / 270px PC, gap 30px, official 9 slide và mỗi hàng khác 20 (giữ cơ chế nhân thẻ gốc, chưa làm Đợt 4); touchRatio 1, loop giữ nguyên, không overflow, không bật autoplay ở reduced-motion, bật khi visible và dừng khi rời viewport. Thử input swipe CDP trên mobile và kéo chuột ở khoảng trống giữa thẻ PC cho hàng official; cả hai mở đúng trang, index đổi 0→1. Kết quả cuối exit 0 cả nền và bản nâng. Probe kéo chuột trực tiếp trên ảnh/link native không ổn định ở cả bản nền và bản nâng; không tự thay UI, chưa chứng minh kéo từ mọi điểm của từng hàng. Kiểm tra các instance bằng phương thức để tránh browser native drag gây sai kết quả test; ghi nhận cần thử PC/iPhone thật.
- Axios mới, build production env và server static local chặn mọi request qua fixture: sai login trả 401 rõ ràng, không lưu user; lần đúng lưu session; gọi AI history và gửi POST với Bearer fixture, nội dung được render. Exit 0 cả nền và bản nâng. Không gọi D1, OpenRouter hoặc endpoint thật.
- Đo Worker hash y hệt, browser fixture không chứng minh phát media thật, tuổi thọ session thật, Safari iPhone hay Windows PC thật. Không tuyên bố 100% loại lỗ hổng ngoài npm audit.
- Production kiểm tra Cloudflare canonical 69a93961-f9f8-4b48-9a3f-0215507eac93, commit 26786f8, success; chưa thay đổi.
