// Exact MAL title mappings from the publisher's own verified YouTube playlists
// (Muse Việt Nam, checked 2026-12-22). Only these actual IDs are embeddable candidates.
const muse={channelId:'UCott96qGP5ADmsB_yNQMvDA',publisher:'Muse Việt Nam',language:'Việt sub'};
const numbered=ids=>ids.map((videoId,i)=>({number:i+1,videoId}));
const entries={
 'tenrai-5114':{...muse,title:'Cang Giả Kim Thuật Sư: Tình Anh Em 2009',totalEpisodes:64,
  playlistId:'PLfhZiSesHvKo',episodes:numbered(['36cI5h2gKM4','nvb_cU_ik-Q','K9t11ZjFT5A'])},
 'tenrai-63347':{...muse,title:'CẢ THẾ GIỚI ĐANG NHẢY MÚA',totalEpisodes:13,
  playlistId:'PLdM751AKK4aMUWcoHj_-iEEGUyl0PrYB5',episodes:numbered(['feMxcjIQVt0','ndg6cMqB-zc','1m118_rYdIU','TdS0np0v2ns','AOJvkbgG7Ps','Gdy5rhFEgfQ','gmGgwhqUVd4','_ajuXFNd-Bo','Fu8Fv7wHrKg','iaXMQ9choU0','epmwgWj-aXo','ZYyDM4ef1b0','nDLC3Ln9BRo'])},
 'tenrai-62435':{...muse,title:'Hậu Phương Mạnh Nhất Thế Giới',totalEpisodes:12,
  playlistId:'PLdM751AKK4aOW_1Tkk-7MsHYXTd2wrmu0',episodes:numbered(['hDorawUXtjs','i4htyM2cfxI','4-fRRQ0pqzw','Iq6MNV3EEt8','B-799tA2JRo','2qslXt45EE8','JGhoNkvKjE0','zRcusBfJTeM','IYkmujxlcUs','mMpZvzAazGA','hNz858smfb0','OzgZnkMcJXg'])},
};
export const getOfficialSeries=id=>Object.hasOwn(entries,id)?entries[id]:null;
export const validVideoId=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{11}$/.test(id);
export const verifiedEpisodes=id=>{const s=getOfficialSeries(id);return s?s.episodes.map(e=>({...e,title:`${s.title} - Tập ${e.number}`,publisher:s.publisher,language:s.language})):[];};
export const officialMalIds=Object.keys(entries).map(id=>id.slice(7));
