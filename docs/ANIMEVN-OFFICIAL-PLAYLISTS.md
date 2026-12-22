# Danh sách tập AnimeVN — 22/12/2026

Đã kiểm tra trực tiếp trang playlist và từng mục do kênh Muse Việt Nam đã xác minh phát hành; 28/28 video ID trả YouTube oEmbed thành công với đúng tác giả, tiêu đề và số tập.
- Hậu Phương Mạnh Nhất Thế Giới: 12/12, https://www.youtube.com/playlist?list=PLdM751AKK4aOW_1Tkk-7MsHYXTd2wrmu0
- Cả Thế Giới Đang Nhảy Múa: 13/13, https://www.youtube.com/playlist?list=PLdM751AKK4aMUWcoHj_-iEEGUyl0PrYB5
- Cang Giả Kim Thuật Sư: 3/64 đã đăng vào playlist tiếng Việt, https://www.youtube.com/playlist?list=PLfhZiSesHvKo

Bộ chọn tập ngay dưới player, nút trước/kế, danh sách thẻ theo Episodes.jsx gốc; không liên kết ra ngoài khi chọn tập. Tập thiếu nguồn hiện rõ và vô hiệu hóa, không đoán URL.
YouTube native player controls, attribution, related-video links are unmodified. YouTube docs explain rel=0 limits recommendations to the same channel, not disabling them. Use the AnimeVN selector to change episodes; no interception or overlay of the provider's controls.

With optional YOUTUBE_API_KEY the server uses explicit playlistItems pagination, validates each video via videos.list (50 IDs/batch, channel/title/duration/region/embeddability); otherwise verified seed. Versioned cache key avoids stale pre-update catalogs. No database migration. Rollback previous Pages deployment 070b846b.
