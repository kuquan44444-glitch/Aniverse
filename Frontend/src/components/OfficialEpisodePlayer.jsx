import React,{useEffect,useRef,useState,useCallback} from 'react';
import {useLocation} from 'react-router-dom';
import {useDispatch,useSelector} from 'react-redux';
import {selectUser} from '../redux/apifetch/AuthSlicer';
import {addToHistory} from '../redux/apifetch/userAnime';
import {getOfficialSeries,validVideoId,verifiedEpisodes} from '../../../Backend/services/official-episode-catalog.js';

// Load the official JS API only for the history feature; a failure never blocks
// the provider's ordinary embedded playback or original-video fallback.
let apiPromise;
function youtubeApi(){
 if(window.YT?.Player)return Promise.resolve(window.YT);
 if(apiPromise)return apiPromise;
 apiPromise=new Promise((resolve,reject)=>{
   const previous=window.onYouTubeIframeAPIReady;
   const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
   const cleanup=()=>{clearTimeout(timer);if(window.onYouTubeIframeAPIReady===ready)window.onYouTubeIframeAPIReady=previous;};
   const fail=()=>{cleanup();script.remove();reject(new Error('YouTube API chưa sẵn sàng'));};
   const ready=()=>{cleanup();try{previous?.();}catch{}resolve(window.YT);};
   const timer=setTimeout(fail,15000);
   window.onYouTubeIframeAPIReady=ready;script.onerror=fail;document.head.appendChild(script);
 }).catch(error=>{apiPromise=null;throw error;});
 return apiPromise;
}

function OfficialFrame({episode,track,onPlaying}){
 const host=useRef(null),frame=useRef(null),playerRef=useRef(null),callback=useRef(onPlaying);
 useEffect(()=>{callback.current=onPlaying;},[onPlaying]);
 useEffect(()=>{
   const node=document.createElement('iframe');
   node.className='h-full w-full';node.title=episode.title;
   node.src='https://www.youtube.com/embed/'+episode.videoId+'?'+new URLSearchParams({rel:'0',playsinline:'1',enablejsapi:'1',origin:location.origin});
   node.referrerPolicy='strict-origin-when-cross-origin';
   node.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
   node.allowFullscreen=true;host.current.appendChild(node);frame.current=node;
   return()=>{try{playerRef.current?.destroy();}catch{}playerRef.current=null;node.remove();frame.current=null;};
 },[episode.videoId]);
 useEffect(()=>{if(frame.current)frame.current.title=episode.title;},[episode.title]);
 useEffect(()=>{
   if(!track||!frame.current||playerRef.current)return;
   let active=true;
   const node=frame.current;
   youtubeApi().then(YT=>{
     if(!active||frame.current!==node||!node.isConnected)return;
     playerRef.current=new YT.Player(node,{events:{onStateChange:event=>{
       if(frame.current===node&&event.data===YT.PlayerState.PLAYING)callback.current?.();
     }}});
   }).catch(()=>{});
   return()=>{active=false;};
 },[track,episode.videoId]);
 return <div ref={host} className="h-full w-full"/>;
}

export default function OfficialEpisodePlayer({animeId,anime,onAvailability,navigationType}){
 const series=getOfficialSeries(animeId);
 const [episodes,setEpisodes]=useState(()=>verifiedEpisodes(animeId));
 const [selected,setSelected]=useState(null);
 const [automatic,setAutomatic]=useState(false);
 const user=useSelector(selectUser),dispatch=useDispatch();
 const location=useLocation(),resume=useRef(false);
 const saved=useRef(new Set());
 useEffect(()=>{
   const controller=new AbortController();let active=true;
   const seed=verifiedEpisodes(animeId);setEpisodes(seed);onAvailability?.(seed.length>0);
   if(series){
    fetch('/api/anime/official-episodes/'+encodeURIComponent(animeId),{signal:controller.signal}).then(r=>r.ok?r.json():null).then(data=>{
      if(!active||!Array.isArray(data?.episodes))return;
      const next=data.episodes.filter(e=>validVideoId(e.videoId)&&Number.isInteger(e.number)&&e.number>0);
      setEpisodes(next);setAutomatic(data.automatic===true);onAvailability?.(next.length>0);
    }).catch(()=>{});
   }
   return()=>{active=false;controller.abort();};
 },[animeId,series,onAvailability]);
 useEffect(()=>{
   if(resume.current)return;
   const id=location.state?.officialVideoId;
   if(!validVideoId(id)||!episodes.some(e=>e.videoId===id))return;
   resume.current=true;setSelected(id);
   if(navigationType==='POP')return;
   const frame=requestAnimationFrame(()=>document.getElementById('official-episodes')?.scrollIntoView({block:'start',behavior:'smooth'}));
   return()=>cancelAnimationFrame(frame);
 },[episodes,location.state?.officialVideoId,navigationType]);
 const episode=episodes.find(e=>e.videoId===selected);
 const onPlaying=useCallback(()=>{
   if(!user?.token||!episode||!anime||!series)return;
   const key=(user.id||user._id||user.username)+':'+episode.videoId;
   if(saved.current.has(key))return;
   saved.current.add(key);
   dispatch(addToHistory({token:user.token,animeId,animeName:series.title,episodeId:episode.videoId,episodeNumber:episode.number,server:'YouTube',category:series.language.includes('lồng tiếng')?'dub':'sub',EpisodeImage:anime.poster})).then(result=>{if(!addToHistory.fulfilled.match(result))saved.current.delete(key);});
 },[user,episode,anime,series,animeId,dispatch]);
 if(!series)return null;
 return <section id="official-episodes" className="max-w-7xl mx-auto px-4 sm:px-6 py-6 text-white scroll-mt-24">
  <h2 className="text-xl sm:text-2xl font-bold text-[#f47521] mb-3">Xem anime bản quyền tại đây</h2>
  <p className="text-sm text-gray-300 mb-3">Nguồn: {series.publisher} · {series.language}. Phát bằng YouTube, có thể thay đổi theo quyền phát hành tại khu vực của bạn.</p>
  {episodes.length>0?<><div className="rounded-xl overflow-hidden bg-gray-950 border border-gray-800 aspect-video">
   {episode?<OfficialFrame key={episode.videoId} episode={episode} track={!!user?.token} onPlaying={onPlaying}/>:
   <div className="h-full flex flex-col items-center justify-center gap-3 px-4 text-center"><p>Chọn tập để mở trình phát chính thức</p><button className="bg-[#f47521] rounded-lg py-2 px-4 text-black font-bold" onClick={()=>setSelected(episodes[0].videoId)}>Phát tập {episodes[0].number}</button></div>}
  </div><div className="flex flex-wrap gap-2 mt-4">{episodes.map(e=><button key={e.videoId} type="button" aria-pressed={selected===e.videoId} onClick={()=>setSelected(e.videoId)} className={`rounded-lg px-4 py-2 border ${selected===e.videoId?'bg-[#f47521] text-black border-[#f47521]':'border-gray-700 bg-gray-900'}`}>Tập {e.number}</button>)}</div>
  {episode&&<a className="inline-block mt-3 text-[#f47521] text-sm" href={`https://www.youtube.com/watch?v=${episode.videoId}`} target="_blank" rel="noopener noreferrer">Mở video gốc trên YouTube nếu trình phát không khả dụng</a>}
  <p className="text-xs text-gray-400 mt-3">{automatic?'Danh sách cập nhật qua YouTube Data API.':'Các tập đã đối chiếu nguồn phát hành chính thức.'} Không phải toàn bộ phim đều đã có tập.</p></>:<p className="text-gray-400">Chưa có tập có thể phát từ kênh chính thức.</p>}
 </section>;
}
