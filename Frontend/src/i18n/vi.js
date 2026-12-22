// Presentation only: preserve all upstream IDs, API values, and route slugs.
const normalize = value => String(value).trim().toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
const labels = {
  home: 'Trang chủ', popular: 'Phổ biến', latests: 'Mới cập nhật', upcomings: 'Sắp chiếu', top10: 'Top 10', airing: 'Đang chiếu', trending: 'Thịnh hành', favorite: 'Yêu thích', favorites: 'Yêu thích',
  completed: 'Đã hoàn thành', 'most favorite': 'Được yêu thích nhất', 'most popular': 'Phổ biến nhất', 'subbed anime': 'Anime phụ đề', 'dubbed anime': 'Anime lồng tiếng', 'recently updated': 'Mới cập nhật', 'recently added': 'Mới thêm',
  'top upcoming': 'Anime sắp chiếu', 'top airing': 'Anime đang chiếu nổi bật', 'tv short': 'Phim ngắn', movie: 'Phim lẻ', movies: 'Phim lẻ', special: 'Tập đặc biệt', tv: 'Phim bộ', 'tv series': 'Phim bộ', ova: 'OVA', ona: 'ONA',
  'latest episode': 'Tập mới nhất', 'latest completed': 'Mới hoàn thành', 'related': 'Liên quan', recommended: 'Đề xuất', discover: 'Khám phá', history: 'Lịch sử xem', watchlist: 'Xem sau', 'your watch history': 'Lịch sử xem của bạn',
  genres: 'Thể loại', type: 'Loại phim', sort: 'Sắp xếp', season: 'Mùa', language: 'Ngôn ngữ', status: 'Trạng thái', rated: 'Phân loại độ tuổi', 'start date': 'Ngày bắt đầu', 'end date': 'Ngày kết thúc', score: 'Điểm đánh giá',
  japanese: 'Tiếng Nhật', english: 'Tiếng Anh', vietnamese: 'Tiếng Việt', chinese: 'Tiếng Trung', korean: 'Tiếng Hàn', main: 'Vai chính', supporting: 'Vai phụ', background: 'Vai quần chúng', spring: 'Xuân', summer: 'Hạ', fall: 'Thu', autumn: 'Thu', winter: 'Đông', sub: 'Phụ đề', dub: 'Lồng tiếng', auto: 'Tự động',
  'finished airing': 'Đã hoàn thành', finished: 'Đã hoàn thành', 'currently airing': 'Đang chiếu', releasing: 'Đang chiếu', 'not yet aired': 'Chưa phát sóng', 'not yet released': 'Sắp chiếu', cancelled: 'Đã hủy', hiatus: 'Tạm ngừng',
  popularity: 'Độ phổ biến', date: 'Ngày', title: 'Tên phim', good: 'Tốt', 'very good': 'Rất tốt', bad: 'Kém',
  action: 'Hành động', adventure: 'Phiêu lưu', comedy: 'Hài hước', drama: 'Chính kịch', romance: 'Tình cảm', fantasy: 'Kỳ ảo', horror: 'Kinh dị', mystery: 'Bí ẩn', thriller: 'Giật gân', suspense: 'Hồi hộp', supernatural: 'Siêu nhiên', 'sci fi': 'Khoa học viễn tưởng', 'science fiction': 'Khoa học viễn tưởng', 'slice of life': 'Đời thường', sports: 'Thể thao', music: 'Âm nhạc', school: 'Học đường', historical: 'Lịch sử', military: 'Quân sự', psychological: 'Tâm lý', mecha: 'Rô-bốt', magic: 'Phép thuật', 'martial arts': 'Võ thuật', game: 'Trò chơi', parody: 'Nhại', police: 'Cảnh sát', samurai: 'Samurai', space: 'Không gian', vampire: 'Ma cà rồng', demons: 'Ác quỷ', car: 'Đua xe', cars: 'Đua xe', kids: 'Thiếu nhi', dementia: 'Siêu thực', 'super power': 'Siêu năng lực', shounen: 'Thiếu niên nam', shonen: 'Thiếu niên nam', shoujo: 'Thiếu nữ', shojo: 'Thiếu nữ', seinen: 'Nam trưởng thành', josei: 'Nữ trưởng thành', isekai: 'Dị giới', harem: 'Hậu cung', ecchi: 'Gợi cảm', 'boys love': 'Tình cảm nam–nam', 'girls love': 'Tình cảm nữ–nữ', 'adult cast': 'Nhân vật trưởng thành', 'work life': 'Công sở', 'urban fantasy': 'Kỳ ảo đô thị',
  'g': 'G', 'pg': 'PG', 'pg 13': 'PG-13', 'r': 'R', 'r+': 'R+', 'rx': 'RX',
};
export function viLabel(value) {
  if (typeof value !== 'string' || !value) return value;
  const key = normalize(value);
  return Object.hasOwn(labels, key) ? labels[key] : value;
}
const errors = {
  'email is already registered. please use a different email.': 'Email đã được đăng ký. Vui lòng sử dụng email khác.',
  'username is already taken. please choose a different username.': 'Tên người dùng đã được sử dụng. Vui lòng chọn tên khác.',
  'user not found': 'Không tìm thấy người dùng', 'invalid credentials': 'Email hoặc mật khẩu không đúng',
  'anime not found': 'Không tìm thấy anime', 'anime already in favorites': 'Anime đã có trong mục yêu thích', 'anime already in watchlist': 'Anime đã có trong danh sách xem sau',
  'added to favorites successfully': 'Đã thêm vào yêu thích', 'added to watchlist successfully': 'Đã thêm vào xem sau',
  'removed from favorites successfully': 'Đã xóa khỏi yêu thích', 'removed from watchlist successfully': 'Đã xóa khỏi xem sau',
  'network error': 'Lỗi kết nối mạng', 'internal server error': 'Lỗi máy chủ', 'message is required.': 'Vui lòng nhập tin nhắn.',
  'user deleted successfully': 'Đã xóa tài khoản', 'failed to fetch chat history': 'Không tải được lịch sử trò chuyện', 'failed to clear chat history': 'Không xóa được lịch sử trò chuyện',
  'invalid token': 'Phiên đăng nhập không hợp lệ', 'token expired': 'Phiên đăng nhập đã hết hạn', 'access denied': 'Không có quyền truy cập',
  'error adding to favorites': 'Không thêm được vào yêu thích', 'error removing from favorites': 'Không xóa được khỏi yêu thích', 'error adding to watchlist': 'Không thêm được vào xem sau', 'error removing from watchlist': 'Không xóa được khỏi xem sau',
  'error fetching anime lists': 'Không tải được danh sách anime', 'error fetching history': 'Không tải được lịch sử xem',
};
export function viMessage(value) {
  if (typeof value !== 'string') return value;
  const key = value.trim().toLowerCase();
  if (Object.hasOwn(errors, key)) return errors[key];
  if (/^request failed with status code \d+$/i.test(value)) return 'Yêu cầu thất bại (' + value.match(/\d+$/)[0] + ').';
  return value;
}
