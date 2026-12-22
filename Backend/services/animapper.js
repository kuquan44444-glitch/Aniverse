// AniMapper catalog only: documented search and metadata endpoints, no media proxy.
const BASE = 'https://api.animapper.net/api/v1/';
const TTL = 5 * 60_000;
const MAX_ENTRIES = 200;
const MAX_REQUESTS = 45;
const WINDOW = 60_000;
const ID = /^animapper-([1-9][0-9]{0,11})$/;
export const isAniMapperId = id => ID.test(String(id));
const slug = id => `animapper-${id}`;
const text = value => typeof value === 'string' ? value.trim() : '';
const title = media => text(media?.titles?.vi) || text(media?.titles?.en) || text(media?.titles?.ja) || 'Chưa có tên';
const image = value => {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
};
const poster = media => image(media?.images?.coverXl) || image(media?.images?.coverLg) || image(media?.images?.coverMd);
const description = media => text(media?.descriptions?.vi) || text(media?.descriptions?.en) || text(media?.descriptions?.ja) || 'Chưa có nội dung giới thiệu.';
const formatLabels = {TV:'Phim bộ', TV_SHORT:'Phim bộ ngắn', MOVIE:'Phim lẻ', SPECIAL:'Tập đặc biệt', OVA:'OVA', ONA:'ONA', MUSIC:'Video âm nhạc'};
const statusLabels = {FINISHED:'Đã hoàn thành',RELEASING:'Đang phát hành',NOT_YET_RELEASED:'Sắp phát hành',CANCELLED:'Đã hủy',HIATUS:'Tạm ngừng'};
const validMedia = m => m?.mediaType === 'ANIME' && Number.isSafeInteger(m.id) && m.id > 0;

export function normalizeCard(media) {
  if (!validMedia(media)) return null;
  return {
    id: slug(media.id), name: title(media), poster: poster(media) || '/anime-placeholder.svg',
    type: formatLabels[media.format] || text(media.format),
    episodes: {}, moreInfo: [media.seasonYear || '', formatLabels[media.format] || '', statusLabels[media.status] || ''],
    metadataOnly: true
  };
}

export function normalizeDetail(media) {
  const card = normalizeCard(media);
  if (!card) throw new AniMapperError(502, 'Dữ liệu anime không hợp lệ.');
  const names = list => Array.isArray(list) ? list.map(item => text(item?.name)).filter(Boolean) : [];
  return {
    metadataOnly: true,
    anime: {
      info: { ...card, description: description(media), stats: { episodes: {} },
        totalEpisodes: Number.isInteger(media.totalUnits) ? media.totalUnits : null,
        durationMinutes: Number.isInteger(media.unitDurationMin) ? media.unitDurationMin : null,
        status: statusLabels[media.status] || null,
        promotionalVideos: [], charactersVoiceActors: [] },
      moreInfo: { studios: names(media.studios).join(', '), genres: names(media.genres), producers: [] }
    },
    seasons: [], relatedAnimes: [], recommendedAnimes: []
  };
}

export class AniMapperError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export function createAniMapper({ fetchImpl = globalThis.fetch, now = Date.now, timeoutMs = 8000 } = {}) {
  const cache = new Map();
  const inflight = new Map();
  let requests = [];

  async function request(endpoint, params) {
    const url = new URL(endpoint, BASE);
    url.search = new URLSearchParams(params);
    const key = url.href;
    const t = now();
    const hit = cache.get(key);
    if (hit && hit.expires > t) return hit.value;
    if (inflight.has(key)) return inflight.get(key);
    requests = requests.filter(ts => t - ts < WINDOW);
    if (requests.length >= MAX_REQUESTS) throw new AniMapperError(429, 'Nguồn dữ liệu đang bận, vui lòng thử lại sau.');
    requests.push(t);
    const task = (async () => {
      let response;
      try {
        response = await fetchImpl(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeoutMs), redirect: 'error' });
      } catch { throw new AniMapperError(502, 'Chưa kết nối được AniMapper.'); }
      if (response.status === 429) throw new AniMapperError(429, 'AniMapper đang giới hạn truy cập. Vui lòng thử lại sau.');
      if (response.status === 404) throw new AniMapperError(404, 'Không tìm thấy anime.');
      if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
        throw new AniMapperError(502, 'AniMapper chưa trả về dữ liệu JSON hợp lệ.');
      }
      let data;
      try { data = await response.json(); } catch { throw new AniMapperError(502, 'Dữ liệu AniMapper không đọc được.'); }
      if (data?.success !== true) throw new AniMapperError(502, 'AniMapper chưa trả về kết quả hợp lệ.');
      if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value);
      cache.set(key, { expires: now() + TTL, value: data });
      return data;
    })();
    inflight.set(key, task);
    try { return await task; } finally { inflight.delete(key); }
  }

  async function search(query, limit = 20) {
    const q = text(query);
    if (!q || q.length > 150) throw new AniMapperError(400, 'Nhập tên anime từ 1 đến 150 ký tự.');
    const data = await request('search', { title: q, mediaType: 'ANIME', limit: String(limit) });
    if (!Array.isArray(data.results)) throw new AniMapperError(502, 'Danh sách anime không hợp lệ.');
    return { animes: data.results.map(normalizeCard).filter(Boolean), searchFilters: {}, total: Number.isInteger(data.total) ? data.total : null };
  }

  async function detail(id) {
    const match = ID.exec(String(id));
    if (!match) throw new AniMapperError(400, 'Mã anime không hợp lệ.');
    const data = await request('metadata', { id: match[1] });
    if (String(data.result?.id) !== match[1]) throw new AniMapperError(502, 'Mã anime phản hồi không khớp.');
    return normalizeDetail(data.result);
  }

  return { search, detail };
}

const api = createAniMapper();
export async function respondAniMapper(res, task) {
  try { res.json({ success:true, data:{data:await task()} }); }
  catch (error) { res.status(error instanceof AniMapperError ? error.status : 502).json({success:false,message:error instanceof AniMapperError ? error.message : 'Không tải được dữ liệu AniMapper.'}); }
}
export const animapperSearch = (req,res) => respondAniMapper(res, () => api.search(req.query.q));
export const animapperSuggest = (req,res) => respondAniMapper(res, async () => ({suggestions:(await api.search(req.query.q,5)).animes}));
export const animapperDetail = (req,res) => respondAniMapper(res, () => api.detail(req.params.id));
