import {useEffect,useLayoutEffect,useRef,useState,useCallback} from 'react';
import {Link,useLocation,useNavigate} from 'react-router-dom';
import {FaPlay,FaSearch,FaServer} from 'react-icons/fa';
import {MdVideoLibrary} from 'react-icons/md';
import {fetchCardAnimeData} from '../redux/apifetch/GetanimeDataSlice';
import {useDispatch,useSelector} from 'react-redux';
import {selectUser} from '../redux/apifetch/AuthSlicer';
import {addToHistory} from '../redux/apifetch/userAnime';
import {validVideoId} from '../../../Backend/services/official-episode-catalog.js';
import {useOfficialCatalog} from '../hooks/useOfficialCatalog.js';

// Load the official JS API for playback state and history; a failure never blocks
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
   const ready=()=>{cleanup();try{previous?.();}catch{/* unrelated callback must not block this player */}if(window.YT?.Player)resolve(window.YT);else fail();};
   const timer=setTimeout(fail,15000);
   window.onYouTubeIframeAPIReady=ready;script.onerror=fail;document.head.appendChild(script);
 }).catch(error=>{apiPromise=null;throw error;});
 return apiPromise;
}

const playerMessages={
 loading:'Đang tải trình phát…',
 ready:'Trình phát đã sẵn sàng.',
 playing:'Đang phát.',
 buffering:'Đang tải dữ liệu video…',
 paused:'Đã tạm dừng.',
 ended:'Đã phát hết tập.',
 blocked:'Trình duyệt chặn tự động phát. Hãy bấm phát trong video.',
 removed:'Không tìm thấy video: có thể đã bị gỡ hoặc chuyển sang riêng tư.',
 embedding:'Chủ sở hữu không cho phép phát nhúng video này.',
 identity:'YouTube không xác nhận được thông tin trình phát.',
 temporary:'Trình phát gặp lỗi tạm thời. Vui lòng thử lại.',
 invalid:'Thông tin video không hợp lệ.',
 connection:'Chưa kết nối được trạng thái trình phát. Video vẫn có thể phát.'
};
const retryable=new Set(['removed','embedding','identity','temporary','invalid','connection']);
const errorStatus=code=>({2:'invalid',5:'temporary',100:'removed',101:'embedding',150:'embedding',153:'identity'})[code]||'temporary';

// The official API reports the URL of the current video, not an ID on each
// event. Validate it before accepting events from a reused iframe.
function currentVideoId(player){
 if(typeof player?.getVideoUrl!=='function')return undefined;
 try{
   const u=new URL(player.getVideoUrl());
   if(u.protocol!=='https:'||!['www.youtube.com','youtube.com','m.youtube.com'].includes(u.hostname))return null;
   const id=u.pathname==='/watch'?u.searchParams.get('v'):u.pathname.startsWith('/embed/')?u.pathname.split('/')[2]:null;
   return validVideoId(id)?id:null;
 }catch{return null;}
}

function OfficialFrame({episode,onPlaying,onStatus,controlRef}){
 const host=useRef(null),callback=useRef(onPlaying),isPlaying=useRef(false);
 const initial=useRef(episode),desired=useRef(episode),[generation,setGeneration]=useState(0);
 useEffect(()=>{
   callback.current=onPlaying;
   // Preserve history for a login during playback, only for the actual episode.
   if(isPlaying.current&&controlRef.current?.confirmedPlaying())callback.current?.(desired.current);
 },[onPlaying,controlRef]);
 // A URL/catalog change outside an accepted user gesture, or a not-ready API,
 // falls back to a fresh ordinary embed. A successfully loaded episode does
 // not change the iframe src or destroy the YT.Player instance.
 useLayoutEffect(()=>{
   if(desired.current.videoId!==episode.videoId){
     desired.current=episode;initial.current=episode;isPlaying.current=false;
     setGeneration(g=>g+1);
   }
 },[episode]);
 useEffect(()=>{
   let active=true,player,ready=false,reused=false,current='loading',expected=initial.current,timer;
   const node=document.createElement('iframe');
   node.className='h-full w-full';node.title=expected.title;
   node.src='https://www.youtube.com/embed/'+expected.videoId+'?'+new URLSearchParams({autoplay:'1',rel:'0',playsinline:'1',enablejsapi:'1',origin:location.origin});
   node.referrerPolicy='strict-origin-when-cross-origin';
   node.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen';
   node.allowFullscreen=true;host.current.appendChild(node);
   const valid=()=>active&&desired.current.videoId===expected.videoId;
   const matches=()=>{
     const actual=currentVideoId(player);
     // For a newly created iframe only, allow missing identity for readiness
     // and errors. A reused iframe must report the selected video's ID.
     return valid()&&(actual===expected.videoId||(!reused&&(actual===undefined||actual===null)));
   };
   const confirmedPlaying=()=>{
     if(!valid()||!isPlaying.current)return false;
     const actual=currentVideoId(player);
     if(actual!==expected.videoId&&(reused||actual!==undefined))return false;
     return !reused||player.getPlayerState?.()===1;
   };
   const publish=state=>{
     if(!valid())return;
     current=state;isPlaying.current=state==='playing';onStatus(state);
   };
   const armTimeout=()=>{
     clearTimeout(timer);
     timer=setTimeout(()=>{if(current==='loading'||current==='buffering')publish('connection');},20000);
   };
   const control={
     confirmedPlaying,
     load(next){
       if(!valid()||!ready||!validVideoId(next?.videoId)||typeof player?.loadVideoById!=='function'||typeof player?.getVideoUrl!=='function'||typeof player?.getPlayerState!=='function')return false;
       const previous=expected,wasReused=reused;
       expected=next;desired.current=next;reused=true;node.title=next.title;
       publish('loading');armTimeout();
       try{
         // Intentionally synchronous in the site's click/change handler.
         // Preserve browser user activation when possible; never force mute.
         player.loadVideoById({videoId:next.videoId,startSeconds:0});
         return true;
       }catch{
         clearTimeout(timer);expected=previous;desired.current=previous;reused=wasReused;
         ready=false;isPlaying.current=false;
         return false;
       }
     }
   };
   controlRef.current=control;
   publish('loading');armTimeout();
   youtubeApi().then(YT=>{
     if(!active||!node.isConnected)return;
     const playing=()=>{
       if(!matches())return;
       const actual=currentVideoId(player);
       if(reused&&(actual!==expected.videoId||player.getPlayerState?.()!==YT.PlayerState.PLAYING))return;
       clearTimeout(timer);publish('playing');
       if(confirmedPlaying())callback.current?.(expected);
     };
     player=new YT.Player(node,{events:{
       onReady:event=>{
         if(!active)return;
         ready=true;
         if(!valid())return;
         clearTimeout(timer);
         if(event.target.getPlayerState?.()===YT.PlayerState.PLAYING)playing();
         else if(current==='loading'||current==='connection')publish('ready');
       },
       onStateChange:event=>{
         if(!matches()||(reused&&player.getPlayerState?.()!==event.data))return;
         if(event.data!==YT.PlayerState.PLAYING)isPlaying.current=false;
         if(event.data===YT.PlayerState.PLAYING)playing();
         else if(!retryable.has(current)&&current!=='blocked'){
           const states={0:'ended',2:'paused',3:'buffering',5:'ready'};
           if(states[event.data]){
             if(event.data!==3||!reused)clearTimeout(timer);
             publish(states[event.data]);
           }
         }
       },
       onError:event=>{if(matches()){clearTimeout(timer);publish(errorStatus(event.data));}},
       onAutoplayBlocked:()=>{if(matches()){clearTimeout(timer);if(!retryable.has(current))publish('blocked');}}
     }});
   }).catch(()=>{clearTimeout(timer);publish('connection');});
   return()=>{
     active=false;isPlaying.current=false;clearTimeout(timer);
     if(controlRef.current===control)controlRef.current=null;
     try{player?.destroy();}catch{/* iframe is removed below */}node.remove();
   };
 },[generation,onStatus,controlRef]);
 return <div ref={host} className="h-full w-full"/>;
}

// Original Episodes layout: video at the top, title, current source and
// responsive episode cards below. YouTube retains its native controls.
export default function OfficialEpisodePlayer({animeId}){
 const catalog=useOfficialCatalog(animeId);
 const {series,episodes,automatic,loading,total:count}=catalog;
 const [playStatus,setPlayStatus]=useState('loading');
 const [attempt,setAttempt]=useState(0);
 const [search,setSearch]=useState('');
 const user=useSelector(selectUser),dispatch=useDispatch();
 const location=useLocation(),navigate=useNavigate();
 const saved=useRef(new Set()),playerControl=useRef(null);
 const raw=useSelector(state=>state.AnimeData.CardAnimeData?.data?.data?.anime?.info);
 const anime=raw?.id===animeId?raw:null;
 const poster=anime?.poster||'/anime-placeholder.svg';
 const requested=new URLSearchParams(location.search).get('episode');
 const first=useRef(episodes[0]?.videoId);
 const episode=requested
   ?(validVideoId(requested)?episodes.find(e=>e.videoId===requested):null)
   :episodes.find(e=>e.videoId===first.current)||episodes[0];
 useEffect(()=>{
   if(series&&!anime)dispatch(fetchCardAnimeData(animeId));
   // Detail metadata is optional: the verified video can open immediately.
 },[animeId,series,anime,dispatch]);
 const onPlaying=useCallback(played=>{
   const episode=episodes.find(e=>e.videoId===played?.videoId);
   if(!user?.token||!episode||!series)return;
   const key=(user.userId||user.id||user._id||user.username)+':'+episode.videoId;
   if(saved.current.has(key))return;
   saved.current.add(key);
   dispatch(addToHistory({token:user.token,animeId,animeName:series.title,episodeId:episode.videoId,episodeNumber:episode.number,server:'YouTube',category:series.language.includes('lồng tiếng')?'dub':'sub',EpisodeImage:poster})).then(result=>{if(!addToHistory.fulfilled.match(result))saved.current.delete(key);});
 },[user,episodes,poster,series,animeId,dispatch]);
 const choose=(e,returnToPlayer=false)=>{
   if(!e||!episodes.some(v=>v.videoId===e.videoId))return;
   if(e.videoId===episode?.videoId){if(returnToPlayer)window.scrollTo({top:0,left:0,behavior:'smooth'});return;}
   playerControl.current?.load(e);
   if(returnToPlayer)window.scrollTo({top:0,left:0,behavior:'smooth'});
   const params=new URLSearchParams(location.search);params.set('episode',e.videoId);
   navigate({pathname:location.pathname,search:'?'+params.toString()},{replace:true,state:{preservePlaybackScroll:true}});
 };
 if(!series)return null;
 const byNumber=new Map(episodes.map(e=>[e.number,e]));
 const slots=Array.from({length:count},(_,i)=>byNumber.get(i+1)||{number:i+1,title:`Tập ${i+1}`,videoId:null});
 const term=search.trim();
 const shown=slots.filter(e=>!term||(/^\d+$/.test(term)?String(e.number).includes(term):e.title.toLowerCase().includes(term.toLowerCase())));
 const prev=episode&&byNumber.get(episode.number-1),next=episode&&byNumber.get(episode.number+1);
 return <div className="min-h-screen mt-1 text-white font-['Crunchyroll_Atyp',_sans-serif] pt-16" id="official-watch-page">
  <div className="w-full">
   <div className="w-full max-w-screen-lg py-4 mx-auto">
    <div id="official-episodes" className="relative w-full aspect-video min-h-[200px] bg-black">
     {episode?<OfficialFrame key={attempt} episode={episode} controlRef={playerControl} onStatus={setPlayStatus} onPlaying={onPlaying}/>:
       <div className="flex items-center justify-center h-full text-center px-4 text-gray-300">{loading?'Đang tải tập phim…':catalog.status==='error'?'Chưa xác nhận được tập phim. Vui lòng thử lại danh sách.':'Tập này chưa có nguồn phát khả dụng.'}</div>}
    </div>
    {/* Site-owned controls sit OUTSIDE the native YouTube iframe. */}
    <div id="animevn-episode-controls" className="flex items-center justify-between flex-wrap gap-2 px-4 sm:px-0 py-3 bg-black">
      <button type="button" disabled={!prev} onClick={()=>choose(prev)} className="bg-gray-900/70 border border-gray-700/50 rounded-lg px-3 py-2 text-sm disabled:opacity-40">Tập trước</button>
      <label className="flex items-center gap-2 text-sm text-gray-300">
       Chọn tập trên AnimeVN
       <select aria-label="Chọn tập trên AnimeVN" className="bg-gray-900/80 border border-[#f47521]/50 rounded-lg px-2 py-2 text-white max-w-[10rem]" value={episode?.videoId||''} onChange={e=>choose(episodes.find(v=>v.videoId===e.target.value))}>
        {!episode&&<option value="" disabled>Chọn tập</option>}
        {slots.map(e=><option key={e.number} value={e.videoId||`unavailable-${e.number}`} disabled={!e.videoId}>Tập {e.number}{e.videoId?'':' (chưa có)'}</option>)}
       </select>
      </label>
      <button type="button" disabled={!next} onClick={()=>choose(next)} className="bg-gray-900/70 border border-gray-700/50 rounded-lg px-3 py-2 text-sm disabled:opacity-40">Tập tiếp</button>
    </div>
    {episode&&<div data-official-player-status role="status" className="flex flex-wrap items-center gap-2 min-h-10 px-4 sm:px-0 text-gray-400 text-xs py-2">
      <span>{playerMessages[playStatus]}</span>
      {retryable.has(playStatus)&&<button type="button" onClick={()=>setAttempt(n=>n+1)} className="text-[#f47521] font-semibold">Thử lại trình phát</button>}
    </div>}
   </div>
  </div>
  <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
   <div className="mb-8">
    <div className="flex gap-2">
      <div className="w-1 h-10 bg-[#f47521] rounded-full"></div>
      <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-200 mb-3">{episode?.title||series.title}</h1>
    </div>
    <div className="flex items-center gap-4 text-gray-400 text-sm flex-wrap">
     {episode&&<span className="bg-gray-800/60 flex gap-2 px-2 py-2 rounded-md text-xs"><MdVideoLibrary className="text-[#f47521]" size={16}/>Tập {episode.number}</span>}
     <Link to={`/anime/${animeId}`} className="text-[#f47521] text-sm">Quay lại thông tin anime</Link>
    </div>
   </div>
   <div className="mb-8">
    <div className="bg-gray-900/50 backdrop-blur-[.1px] border border-gray-700/50 rounded-xl px-4 py-3 flex items-center justify-between mb-2 shadow">
     <div className="flex flex-col">
      <div className="flex w-full items-center gap-3"><FaServer className="text-[#f47521] text-lg"/><span className="font-bold text-white text-base uppercase">YouTube</span><span className="ml-2 bg-gray-800/60 text-xs text-white px-2 py-0.5 rounded font-semibold uppercase tracking-wide">{series.language}</span></div>
      <div className="text-gray-300 text-xs mt-2">Nguồn: {series.publisher}. Phát hành tùy khu vực.</div>
      {episode&&<a href={`https://www.youtube.com/watch?v=${episode.videoId}`} target="_blank" rel="noopener noreferrer" className="text-[#f47521] mt-2 text-xs">Mở video gốc trên YouTube nếu trình phát không khả dụng</a>}
     </div>
    </div>
   </div>
   <div className="mt-8">
     <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
       <h2 className="text-xl md:text-2xl font-bold text-gray-200">Danh sách tập phim ({count})</h2>
       {count>0&&<div className="relative"><input aria-label="Tìm tập phim" placeholder="Tìm tập phim" value={search} onChange={e=>setSearch(e.target.value)} className="bg-gray-900/80 border-2 border-gray-700 text-sm text-white rounded-xl pr-9 pl-3 py-1.5 focus:outline-none focus:border-[#f47521] transition-all duration-300 w-40 h-9"/><FaSearch className="absolute right-3 top-3 text-gray-400" size={14}/></div>}
     </div>
     <p className="text-sm text-gray-400 mb-3">{episodes.length}/{count} tập có nguồn chính thức · Chọn tập bằng danh sách trên AnimeVN.</p>
     {catalog.status==='error'&&<div data-official-catalog-status role="status" className="text-sm text-gray-400 mb-3">Chưa cập nhật được danh sách. Đang dùng dữ liệu đã có. <button type="button" className="text-[#f47521] font-semibold" onClick={catalog.retry}>Thử lại danh sách</button></div>}
     <div className="grid grid-cols-1 md:grid-cols-2 gap-4" id="animevn-episode-list">
       {shown.map(e=><button type="button" key={e.number} aria-label={`Tập ${e.number}`} disabled={!e.videoId} aria-pressed={!!e.videoId&&e.videoId===episode?.videoId} onClick={()=>choose(e,true)}
        className={`relative group flex items-center bg-gray-900/70 rounded-lg border-gray-800 hover:bg-gray-900/85 border hover:ring-2 hover:ring-[#f47521] hover:text-[#f47521] transition-all duration-300 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 h-20 min-h-[80px] text-left ${e.videoId&&e.videoId===episode?.videoId?'ring-2 ring-[#f47521] text-[#f47521]':'text-white'}`}>
         <div className="relative w-24 md:w-28 min-w-[96px] h-full overflow-hidden rounded-lg bg-gray-800">
          <img src={poster} alt="" loading="lazy" decoding="async" className="w-full h-full object-cover block group-hover:scale-150 transition-all duration-700" draggable={false}/>
          <div className="absolute bottom-1 left-1 bg-[#181818] text-[#f47521] text-[10px] font-semibold px-2 py-0.5 rounded shadow">Tập {e.number}</div>
          <div className="w-full h-full bg-black/70 flex items-center justify-center absolute top-0 left-0 group-hover:opacity-100 opacity-0 transition-all duration-500"><FaPlay/></div>
         </div>
         <div className="flex-1 flex flex-col justify-center px-2 py-1 min-w-0"><span className="text-sm truncate">{e.title}</span>{!e.videoId&&<span className="text-xs text-gray-400">Chưa có nguồn phát</span>}</div>
       </button>)}
     </div>
     {!shown.length&&<p className="text-gray-400 text-sm py-4">{count?'Không tìm thấy tập phù hợp.':'Chưa có tập có thể phát từ kênh chính thức.'}</p>}
     <p className="text-xs text-gray-400 mt-4">{loading?'Đang cập nhật danh sách tập…':automatic?'Danh sách cập nhật qua YouTube Data API.':'Các tập đã đối chiếu nguồn phát hành chính thức.'} Không phải toàn bộ phim đều đã có tập.</p>
   </div>
  </div>
 </div>;
}
