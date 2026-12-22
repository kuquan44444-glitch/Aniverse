// Manually matched MAL IDs and verified publisher videos (YouTube oEmbed, 2026-12-22).
// Only these exact known title/channel mappings can be expanded via YouTube Data API.
const muse = {channelId:'UCott96qGP5ADmsB_yNQMvDA',publisher:'Muse Việt Nam',language:'Việt sub'};
const entries = {
 'tenrai-5114':{...muse,title:'Cang Giả Kim Thuật Sư: Tình Anh Em 2009',episodes:[{number:1,videoId:'36cI5h2gKM4'},{number:2,videoId:'nvb_cU_ik-Q'}]},
 'tenrai-63347':{...muse,title:'CẢ THẾ GIỚI ĐANG NHẢY MÚA',episodes:[{number:1,videoId:'feMxcjIQVt0'}]},
 'tenrai-62435':{...muse,title:'Hậu Phương Mạnh Nhất Thế Giới',episodes:[{number:1,videoId:'hDorawUXtjs'}]},
};
export const getOfficialSeries=id=>Object.hasOwn(entries,id)?entries[id]:null;
export const validVideoId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id);
export const verifiedEpisodes=id=>{const s=getOfficialSeries(id);return s?s.episodes.map(e=>({...e,title:`${s.title} - Tập ${e.number}`,publisher:s.publisher,language:s.language})):[];};

export const officialMalIds=Object.keys(entries).map(id=>id.slice(7));
