import {getOfficialSeries,validVideoId,verifiedEpisodes} from './official-episode-catalog.js';
const YOUTUBE='https://www.googleapis.com/youtube/v3/';
const normalize=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9 ]+/g,' ').replace(/\s+/g,' ').trim();
const durationSeconds=value=>{const m=/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value||'');return m?Number(m[1]||0)*3600+Number(m[2]||0)*60+Number(m[3]||0):0;};
export function certifiedEpisode(video,series) {
 const t=video?.snippet?.title;
 if(typeof t!=='string'||video.snippet.channelId!==series.channelId||!validVideoId(video.id))return null;
 const clean=normalize(t),prefix=normalize(series.title);
 if(!clean.startsWith(prefix+' tap ')||/\b(trailer|teaser|preview|shorts|recap|livestream|pv)\b/.test(clean))return null;
 const match=/^tap (\d{1,4})(?:\b|$)/.exec(clean.slice(prefix.length).trim());
 if(!match||Number(match[1])<1||Number(match[1])>1000)return null;
 if(video.status?.embeddable!==true||video.status?.privacyStatus!=='public'||video.snippet.liveBroadcastContent!=='none')return null;
 const seconds=durationSeconds(video.contentDetails?.duration);
 if(seconds<12*60||seconds>90*60)return null;
 const rr=video.contentDetails?.regionRestriction;
 if(rr?.blocked?.includes('VN')||(Array.isArray(rr?.allowed)&&!rr.allowed.includes('VN')))return null;
 return {number:Number(match[1]),videoId:video.id,title:t,publisher:series.publisher,language:series.language};
}
async function google(fetchImpl,key,endpoint,params) {
 const url=new URL(endpoint,YOUTUBE);url.search=new URLSearchParams(params);
 const response=await fetchImpl(url,{headers:{'X-Goog-Api-Key':key,Accept:'application/json'},signal:AbortSignal.timeout(7000),redirect:'error'});
 if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))throw Error('YouTube API unavailable');
 const data=await response.json();if(!Array.isArray(data.items))throw Error('Invalid YouTube API data');return data.items;
}
export async function listOfficialEpisodes(id,{apiKey,fetchImpl=globalThis.fetch}={}) {
 const series=getOfficialSeries(id);if(!series)return {episodes:[],automatic:false,source:'youtube-official'};
 const manual=verifiedEpisodes(id);
 if(!apiKey)return {episodes:manual,automatic:false,source:'youtube-official'};
 try{
  const search=await google(fetchImpl,apiKey,'search',{part:'snippet',channelId:series.channelId,q:series.title+' Tập',type:'video',videoEmbeddable:'true',regionCode:'VN',safeSearch:'strict',maxResults:'35',order:'date'});
  const ids=[...new Set([...manual.map(e=>e.videoId),...search.map(v=>v.id?.videoId).filter(validVideoId)])].slice(0,50);
  if(!ids.length)return {episodes:[],automatic:true,source:'youtube-official'};
  const videos=await google(fetchImpl,apiKey,'videos',{part:'snippet,contentDetails,status',id:ids.join(',')});
  const values=videos.map(v=>certifiedEpisode(v,series)).filter(Boolean).sort((a,b)=>a.number-b.number);
  const episodes=[...new Map(values.map(v=>[v.number,v])).values()];
  return {episodes,automatic:true,source:'youtube-official'};
 }catch{return {episodes:manual,automatic:false,source:'youtube-official'};}
}
