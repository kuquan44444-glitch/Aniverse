import React,{useEffect,useState} from 'react';
import {getOfficialSeries,validVideoId,verifiedEpisodes} from '../../../Backend/services/official-episode-catalog.js';

export default function OfficialEpisodePlayer({animeId,onAvailability}){
 const series=getOfficialSeries(animeId);
 const [episodes,setEpisodes]=useState(()=>verifiedEpisodes(animeId));
 const [selected,setSelected]=useState(null);
 const [automatic,setAutomatic]=useState(false);
 useEffect(()=>{
   let active=true;setSelected(null);setAutomatic(false);
   const seed=verifiedEpisodes(animeId);setEpisodes(seed);onAvailability?.(seed.length>0);
   if(series){
    fetch(`/api/anime/official-episodes/${encodeURIComponent(animeId)}`).then(r=>r.ok?r.json():null).then(data=>{
      if(!active||!Array.isArray(data?.episodes))return;
      const next=data.episodes.filter(e=>validVideoId(e.videoId)&&Number.isInteger(e.number)&&e.number>0);
      setEpisodes(next);setAutomatic(data.automatic===true);onAvailability?.(next.length>0);
    }).catch(()=>{});
   }
   return()=>{active=false;};
 },[animeId,series,onAvailability]);
 if(!series)return null;
 const episode=episodes.find(e=>e.videoId===selected);
 return <section id="official-episodes" className="max-w-7xl mx-auto px-4 sm:px-6 py-6 text-white scroll-mt-24">
  <h2 className="text-xl sm:text-2xl font-bold text-[#f47521] mb-3">Xem anime bản quyền tại đây</h2>
  <p className="text-sm text-gray-300 mb-3">Nguồn: {series.publisher} · {series.language}. Phát bằng YouTube, có thể thay đổi theo quyền phát hành tại khu vực của bạn.</p>
  {episodes.length>0?<><div className="rounded-xl overflow-hidden bg-gray-950 border border-gray-800 aspect-video">
   {episode?<iframe key={episode.videoId} className="h-full w-full" title={episode.title} src={`https://www.youtube.com/embed/${episode.videoId}?rel=0&playsinline=1`} referrerPolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" allowFullScreen/>:
   <div className="h-full flex flex-col items-center justify-center gap-3 px-4 text-center"><p>Chọn tập để mở trình phát chính thức</p><button className="bg-[#f47521] rounded-lg py-2 px-4 text-black font-bold" onClick={()=>setSelected(episodes[0].videoId)}>Phát tập {episodes[0].number}</button></div>}
  </div><div className="flex flex-wrap gap-2 mt-4">{episodes.map(e=><button key={e.videoId} type="button" aria-pressed={selected===e.videoId} onClick={()=>setSelected(e.videoId)} className={`rounded-lg px-4 py-2 border ${selected===e.videoId?'bg-[#f47521] text-black border-[#f47521]':'border-gray-700 bg-gray-900'}`}>Tập {e.number}</button>)}</div>
  {episode&&<a className="inline-block mt-3 text-[#f47521] text-sm" href={`https://www.youtube.com/watch?v=${episode.videoId}`} target="_blank" rel="noopener noreferrer">Mở video gốc trên YouTube nếu trình phát không khả dụng</a>}
  <p className="text-xs text-gray-400 mt-3">{automatic?'Danh sách cập nhật qua YouTube Data API.':'Các tập đã đối chiếu nguồn phát hành chính thức.'} Không phải toàn bộ phim đều đã có tập.</p></>:<p className="text-gray-400">Chưa có tập có thể phát từ kênh chính thức.</p>}
 </section>;
}
